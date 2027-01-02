"""Screenshot evidence: upload, serve, attach to reports, limits, cleanup, schema upgrade."""

from __future__ import annotations

import copy
import sqlite3
from datetime import timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from test_api import sample_progress, save

# The server only checks the WebP signature, so a signature plus filler is enough.
WEBP = b"RIFF\x24\x00\x00\x00WEBPVP8L" + b"\x00" * 24
PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 24


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    monkeypatch.setenv("QA_DATA_DIR", str(tmp_path))
    from qa_server.main import app

    return TestClient(app)


@pytest.fixture()
def no_grace(monkeypatch: pytest.MonkeyPatch) -> None:
    """Clean up unused screenshots straight away instead of after 10 minutes."""
    from qa_server import screenshots

    monkeypatch.setattr(screenshots, "ORPHAN_GRACE", timedelta(0))


def upload(client: TestClient, data: bytes = WEBP, ctype: str = "image/webp"):
    return client.post("/api/screenshots", content=data, headers={"Content-Type": ctype})


def shot_id(client: TestClient) -> str:
    r = upload(client)
    assert r.status_code == 201, r.text
    return r.json()["id"]


def with_shots(progress: dict, attempt_shots: list[dict], draft_shots: list[dict] | None = None) -> dict:
    """sample_progress() with screenshots on QA-106 attempt 1's report, and optionally a draft report."""
    p = copy.deepcopy(progress)
    p["ticketAttempts"]["QA-106"][0]["reports"][0]["screenshots"] = attempt_shots
    if draft_shots is not None:
        p["drafts"]["QA-109"]["reports"] = [{"id": "d1", "title": "Draft report", "steps": [], "expected": "", "actual": "",
                                             "severity": "", "priority": "", "category": "", "area": "", "screenshots": draft_shots}]
    return p


# ---------- Upload and serve ----------

def test_upload_and_fetch(client: TestClient, tmp_path: Path) -> None:
    r = upload(client)
    assert r.status_code == 201
    body = r.json()
    assert body["mime"] == "image/webp" and body["bytes"] == len(WEBP)
    assert body["url"] == f"/api/screenshots/{body['id']}"
    assert (tmp_path / "evidence" / f"{body['id']}.webp").read_bytes() == WEBP

    got = client.get(body["url"])
    assert got.status_code == 200
    assert got.headers["content-type"] == "image/webp"
    assert got.content == WEBP


@pytest.mark.parametrize(
    ("data", "ctype", "status"),
    [
        (PNG, "image/png", 415),         # wrong type
        (PNG, "image/webp", 415),        # says WebP, but the bytes aren't
        (WEBP, "application/json", 415),
        (b"", "image/webp", 400),        # empty body
        (WEBP + b"\x00" * (2 * 1024 * 1024), "image/webp", 413),  # just over 2 MB
    ],
)
def test_bad_uploads_are_refused(client: TestClient, tmp_path: Path, data: bytes, ctype: str, status: int) -> None:
    r = upload(client, data, ctype)
    assert r.status_code == status
    assert r.json()["detail"]
    assert not (tmp_path / "evidence").exists() or not any((tmp_path / "evidence").iterdir())
    assert client.get("/api/screenshots").json() == []


def test_exactly_2_mb_is_allowed(client: TestClient) -> None:
    data = WEBP + b"\x00" * (2 * 1024 * 1024 - len(WEBP))
    assert upload(client, data).status_code == 201


def test_unknown_or_odd_ids_are_404(client: TestClient) -> None:
    assert client.get("/api/screenshots/" + "0" * 32).status_code == 404
    assert client.get("/api/screenshots/not-an-id").status_code == 404
    assert client.get("/api/screenshots/..%2Fqa-academy.db").status_code == 404


# ---------- Attached to reports ----------

def test_screenshots_round_trip_with_the_report(client: TestClient, tmp_path: Path) -> None:
    a, b = shot_id(client), shot_id(client)
    shots = [{"id": a, "caption": "Before: quantity 1"}, {"id": b, "caption": "", "width": 800, "height": 600}]
    p = with_shots(sample_progress(), shots)
    assert save(client, p, 0).status_code == 200
    assert client.get("/api/progress").json()["progress"] == p

    conn = sqlite3.connect(tmp_path / "qa-academy.db")
    rows = conn.execute(
        """SELECT a.ticket_id, a.attempt_no, rs.position, rs.screenshot_id, rs.caption
           FROM report_screenshots rs JOIN bug_reports r ON r.id = rs.report_id JOIN ticket_attempts a ON a.id = r.attempt_id
           ORDER BY rs.position"""
    ).fetchall()
    conn.close()
    assert rows == [("QA-106", 1, 0, a, "Before: quantity 1"), ("QA-106", 1, 1, b, "")]


def test_link_survives_saves_that_renumber_rows(client: TestClient) -> None:
    a = shot_id(client)
    p = with_shots(sample_progress(), [{"id": a, "caption": "after"}])
    save(client, p, 0)
    # A new ticket that sorts first pushes every attempt row down, as in the real app.
    p2 = copy.deepcopy(p)
    p2["ticketAttempts"] = {"QA-100": [{"ticketId": "QA-100", "verdict": "pass", "reports": [], "hintsUsed": 0, "score": 100,
                                        "breakdown": {}, "timestamp": "2026-12-17T00:00:00.000Z"}], **p2["ticketAttempts"]}
    save(client, p2, 1)
    report = client.get("/api/progress").json()["progress"]["ticketAttempts"]["QA-106"][0]["reports"][0]
    assert report["screenshots"] == [{"id": a, "caption": "after"}]
    used = client.get("/api/screenshots").json()[0]["usedIn"]
    assert used == [{"ticketId": "QA-106", "attemptNo": 1, "reportTitle": report["title"], "caption": "after"}]


def test_empty_screenshot_list_round_trips(client: TestClient) -> None:
    p = with_shots(sample_progress(), [])
    save(client, p, 0)
    assert client.get("/api/progress").json()["progress"] == p


def test_more_than_6_per_report_is_refused(client: TestClient) -> None:
    ids = [shot_id(client) for _ in range(7)]
    p = with_shots(sample_progress(), [{"id": i, "caption": ""} for i in ids])
    r = save(client, p, 0)
    assert r.status_code == 422 and "limit is 6" in r.json()["detail"]
    assert client.get("/api/progress").json() == {"progress": None, "version": 0}
    # 6 is fine.
    p6 = with_shots(sample_progress(), [{"id": i, "caption": ""} for i in ids[:6]])
    assert save(client, p6, 0).status_code == 200


def test_drafts_are_limited_too(client: TestClient) -> None:
    p = with_shots(sample_progress(), [], draft_shots=[{"id": "x", "caption": ""}] * 7)
    assert save(client, p, 0).status_code == 422


def test_screenshot_without_id_is_refused(client: TestClient) -> None:
    assert save(client, with_shots(sample_progress(), [{"caption": "no id"}]), 0).status_code == 422


# ---------- Cleanup ----------

def test_unused_screenshots_are_deleted_after_a_save(client: TestClient, tmp_path: Path, no_grace: None) -> None:
    in_attempt, in_draft, unused = shot_id(client), shot_id(client), shot_id(client)
    p = with_shots(sample_progress(), [{"id": in_attempt, "caption": ""}], draft_shots=[{"id": in_draft, "caption": ""}])
    save(client, p, 0)
    kept = {s["id"]: s for s in client.get("/api/screenshots").json()}
    assert set(kept) == {in_attempt, in_draft}
    assert kept[in_draft]["inDraft"] is True and kept[in_draft]["usedIn"] == []
    assert not (tmp_path / "evidence" / f"{unused}.webp").exists()
    assert client.get(f"/api/screenshots/{unused}").status_code == 404

    # Discarding the draft deletes its screenshot; the submitted attempt's stays.
    p2 = copy.deepcopy(p)
    p2["drafts"] = {}
    save(client, p2, 1)
    assert [s["id"] for s in client.get("/api/screenshots").json()] == [in_attempt]
    assert not (tmp_path / "evidence" / f"{in_draft}.webp").exists()

    # Resetting progress deletes the rest.
    save(client, {"lessonsDone": [], "quizAttempts": {}, "ticketAttempts": {}}, 2)
    assert client.get("/api/screenshots").json() == []
    assert list((tmp_path / "evidence").iterdir()) == []


def test_a_screenshot_shared_by_a_revision_stays_while_either_uses_it(client: TestClient, no_grace: None) -> None:
    a = shot_id(client)
    p = with_shots(sample_progress(), [{"id": a, "caption": ""}], draft_shots=[{"id": a, "caption": ""}])
    save(client, p, 0)
    p["drafts"] = {}
    save(client, p, 1)
    assert [s["id"] for s in client.get("/api/screenshots").json()] == [a]


def test_screenshots_on_session_notes_are_kept(client: TestClient, no_grace: None) -> None:
    """Exploratory session notes (in a draft, then in a submitted attempt) keep their screenshots."""
    in_draft_note, in_attempt_note, unused = shot_id(client), shot_id(client), shot_id(client)
    p = copy.deepcopy(sample_progress())
    p["drafts"]["QA-109"]["session"] = {"phase": "explore", "answers": {}, "severities": {},
                                        "notes": [{"id": "n1", "text": "qty -7 accepted", "screenshots": [{"id": in_draft_note, "caption": ""}]}]}
    p["ticketAttempts"]["QA-106"][0]["session"] = {"phase": "writeup", "answers": {}, "severities": {},
                                                   "notes": [{"id": "n2", "text": "search misses", "screenshots": [{"id": in_attempt_note, "caption": ""}]}]}
    save(client, p, 0)
    assert {s["id"] for s in client.get("/api/screenshots").json()} == {in_draft_note, in_attempt_note}
    assert unused not in {s["id"] for s in client.get("/api/screenshots").json()}
    # The attempt's session round-trips untouched.
    assert client.get("/api/progress").json()["progress"]["ticketAttempts"]["QA-106"][0]["session"]["notes"][0]["id"] == "n2"


def test_screenshots_on_the_open_report_are_kept(client: TestClient, no_grace: None) -> None:
    """The report open in the form (autosaved in the draft) keeps its screenshots."""
    in_open, unused = shot_id(client), shot_id(client)
    p = copy.deepcopy(sample_progress())
    p["drafts"]["QA-109"]["openReport"] = {"id": "r9", "title": "Half written", "steps": [], "expected": "", "actual": "", "severity": "",
                                           "priority": "", "category": "", "area": "", "screenshots": [{"id": in_open, "caption": ""}]}
    save(client, p, 0)
    assert {s["id"] for s in client.get("/api/screenshots").json()} == {in_open}
    assert unused not in {s["id"] for s in client.get("/api/screenshots").json()}


def test_fresh_uploads_get_a_grace_period(client: TestClient) -> None:
    a = shot_id(client)  # uploaded, but the draft that uses it hasn't been saved yet
    save(client, sample_progress(), 0)
    assert [s["id"] for s in client.get("/api/screenshots").json()] == [a]


def test_stats_count_screenshots(client: TestClient) -> None:
    shot_id(client)
    save(client, sample_progress(), 0)
    assert client.get("/api/stats").json()["screenshots"] == 1


# ---------- Schema upgrade ----------

def test_a_version_1_database_is_upgraded_in_place(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    from qa_server import db

    conn = sqlite3.connect(tmp_path / "qa-academy.db", isolation_level=None)
    for statement in db._statements(db.MIGRATIONS[1]):
        conn.execute(statement)
    conn.execute("PRAGMA user_version = 1")
    conn.execute("INSERT INTO profile (id, version, xp) VALUES (1, 7, 900)")
    conn.execute("INSERT INTO lessons_done VALUES ('1.1', 0, '2026-12-01T00:00:00.000Z')")
    conn.close()

    monkeypatch.setenv("QA_DATA_DIR", str(tmp_path))
    from qa_server.main import app

    c = TestClient(app)
    assert c.get("/api/health").json()["schemaVersion"] == 2
    got = c.get("/api/progress").json()
    assert got["version"] == 7 and got["progress"]["xp"] == 900 and got["progress"]["lessonsDone"] == ["1.1"]
    assert upload(c).status_code == 201

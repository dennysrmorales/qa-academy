"""API tests. Each test gets its own empty database in a temp folder."""

from __future__ import annotations

import copy
import json
import os
from pathlib import Path

import pytest
from fastapi.testclient import TestClient


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    monkeypatch.setenv("QA_DATA_DIR", str(tmp_path))
    from qa_server.main import app

    return TestClient(app)


def sample_progress() -> dict:
    """Progress that uses every field: attempts with reports, steps, evidence, revisions, drafts."""
    report = {
        "id": "r1",
        "title": "Cart quantity accepts 0 and negative values",
        "steps": ["Add Ceramic Mug to the cart", "Set quantity to -2"],
        "expected": "Rejected with an error",
        "actual": "Accepted; total goes down by $40",
        "severity": "Critical",
        "priority": "P2",
        "category": "Validation",
        "area": "Cart quantity",
        "evidence": {"kind": "network", "summary": "PATCH /api/cart 200", "payload": {"status": 200, "request": {"qty": -2}}},
    }
    return {
        "lessonsDone": ["1.1", "1.2", "2.1"],
        "quizAttempts": {"m1": [80, 100], "m2": [92.5]},
        "ticketAttempts": {
            "QA-106": [
                {"ticketId": "QA-106", "verdict": "fail", "reports": [report], "criteria": {"0": "pass", "2": "fail"},
                 "hintsUsed": 0, "score": 84, "breakdown": {"verdict": 40, "identification": 15, "quality": 29},
                 "timestamp": "2026-12-15T10:00:00.000Z"},
                {"ticketId": "QA-106", "verdict": "fail", "reports": [{**report, "id": "r2", "evidence": None} | {"evidence": {"kind": "sql", "summary": "SELECT * FROM cart", "payload": [[1, -2]]}}],
                 "criteria": {}, "hintsUsed": 1, "score": 100, "breakdown": {"verdict": 40}, "timestamp": "2026-12-16T10:00:00.000Z",
                 "timedOut": False, "revisedFrom": 1},
            ],
            "QA-102": [
                {"ticketId": "QA-102", "verdict": "pass", "reports": [], "hintsUsed": 0, "score": 0, "breakdown": {},
                 "timestamp": "2026-12-14T09:00:00.000Z", "timedOut": True},
            ],
        },
        "sqlChallengesDone": ["sql-1"],
        "widgetsDone": [],
        "drafts": {"QA-109": {"ticketId": "QA-109", "startedAt": "2026-12-17T08:00:00.000Z", "verdict": None, "reports": [], "criteria": {}, "hintsUsed": 0}},
        "xp": 900,
        "badges": ["first-ticket", "bug-hunter"],
        "lastVisited": "/lab",
        "streakDays": 4,
        "lastActiveDate": "2026-12-17",
        "settings": {"hintsHidden": False, "confirmHints": True},
    }


def save(client: TestClient, progress: dict, base: int):
    return client.put("/api/progress", json={"progress": progress, "baseVersion": base})


def test_health(client: TestClient) -> None:
    body = client.get("/api/health").json()
    assert body["ok"] is True and body["schemaVersion"] == 2


def test_empty_server_has_no_progress(client: TestClient) -> None:
    assert client.get("/api/progress").json() == {"progress": None, "version": 0}


def test_round_trip_is_exact(client: TestClient) -> None:
    p = sample_progress()
    r = save(client, p, 0)
    assert r.status_code == 200 and r.json() == {"version": 1}
    got = client.get("/api/progress").json()
    assert got["version"] == 1
    assert got["progress"] == p


def test_unknown_fields_are_kept(client: TestClient) -> None:
    p = sample_progress()
    p["futureThing"] = {"a": 1}
    p["settings"]["theme"] = "dark"
    p["ticketAttempts"]["QA-102"][0]["note"] = "kept"
    p["ticketAttempts"]["QA-106"][0]["reports"][0]["screenshotIds"] = [7]
    save(client, p, 0)
    assert client.get("/api/progress").json()["progress"] == p


def test_saves_must_be_based_on_the_latest_version(client: TestClient) -> None:
    p = sample_progress()
    assert save(client, p, 0).json()["version"] == 1
    newer = copy.deepcopy(p) | {"xp": 950}
    assert save(client, newer, 1).json()["version"] == 2
    # An old tab still on version 1 is refused, and the newer copy is untouched.
    stale = save(client, copy.deepcopy(p) | {"xp": 1}, 1)
    assert stale.status_code == 409 and stale.json()["version"] == 2
    assert client.get("/api/progress").json()["progress"]["xp"] == 950


def test_first_save_must_start_from_zero(client: TestClient) -> None:
    assert save(client, sample_progress(), 3).status_code == 409


def test_a_failed_save_changes_nothing(client: TestClient) -> None:
    p = sample_progress()
    save(client, p, 0)
    bad = copy.deepcopy(p)
    bad["ticketAttempts"]["QA-106"][0]["reports"][0]["steps"] = [{"not": "text"}]  # can't be stored as a step
    with pytest.raises(Exception):
        save(client, bad, 1)
    assert client.get("/api/progress").json() == {"progress": p, "version": 1}


def test_bad_body_is_rejected(client: TestClient) -> None:
    assert client.put("/api/progress", json={"progress": {"xp": "lots"}, "baseVersion": 0}).status_code == 422
    assert client.put("/api/progress", json={"baseVersion": 0}).status_code == 422


def test_data_is_really_in_tables(client: TestClient, tmp_path: Path) -> None:
    import sqlite3

    save(client, sample_progress(), 0)
    conn = sqlite3.connect(tmp_path / "qa-academy.db")
    q = lambda sql: conn.execute(sql).fetchall()  # noqa: E731
    assert q("SELECT ticket_id, attempt_no, score FROM ticket_attempts ORDER BY ticket_id, attempt_no") == [
        ("QA-102", 1, 0), ("QA-106", 1, 84), ("QA-106", 2, 100)]
    assert q("SELECT COUNT(*) FROM report_steps") == [(4,)]
    assert q("SELECT kind FROM evidence ORDER BY id") == [("network",), ("sql",)]
    assert q("SELECT category, COUNT(*) FROM bug_reports GROUP BY category") == [("Validation", 2)]
    conn.close()


def test_completed_at_survives_later_saves(client: TestClient, tmp_path: Path) -> None:
    import sqlite3

    p = sample_progress()
    save(client, p, 0)
    conn = sqlite3.connect(tmp_path / "qa-academy.db")
    first = conn.execute("SELECT completed_at FROM lessons_done WHERE lesson_id = '1.1'").fetchone()[0]
    save(client, p | {"lessonsDone": [*p["lessonsDone"], "2.2"]}, 1)
    assert conn.execute("SELECT completed_at FROM lessons_done WHERE lesson_id = '1.1'").fetchone()[0] == first
    conn.close()


def test_attempts_and_stats(client: TestClient) -> None:
    save(client, sample_progress(), 0)
    rows = client.get("/api/attempts", params={"ticket_id": "QA-106"}).json()
    assert [(r["attemptNo"], r["score"], r["revisedFrom"]) for r in rows] == [(2, 100, 1), (1, 84, None)]
    assert len(client.get("/api/attempts").json()) == 3
    s = client.get("/api/stats").json()
    assert s["ticketsAttempted"] == 2 and s["ticketAttempts"] == 3
    assert s["bestScoreByTicket"] == {"QA-102": 0, "QA-106": 100}
    assert s["averageBestTicketScore"] == 50
    assert s["bugReportsByCategory"] == {"Validation": 2}
    assert s["lessonsDone"] == 3 and s["xp"] == 900


def test_unknown_api_path_is_404_json(client: TestClient) -> None:
    r = client.get("/api/nope")
    assert r.status_code == 404 and "No such endpoint" in r.json()["detail"]


@pytest.mark.skipif(not os.environ.get("QA_EXPORT_FILE"), reason="set QA_EXPORT_FILE to a Settings export to check it round-trips")
def test_real_export_round_trips(client: TestClient) -> None:
    exported = json.loads(Path(os.environ["QA_EXPORT_FILE"]).read_text(encoding="utf-8"))["progress"]
    save(client, exported, 0)
    assert client.get("/api/progress").json()["progress"] == exported


def test_several_evidence_items_round_trip(client: TestClient) -> None:
    """A report can hold several pieces of evidence (a request and a SQL result); they come back in order."""
    p = copy.deepcopy(sample_progress())
    evs = [{"kind": "network", "summary": "PATCH /api/cart 200", "payload": {"status": 200}},
           {"kind": "sql", "summary": "SELECT * FROM cart_items", "payload": {"rows": [[1, -2]]}}]
    p["ticketAttempts"]["QA-106"][0]["reports"][0]["evidence"] = evs
    save(client, p, 0)
    assert client.get("/api/progress").json()["progress"]["ticketAttempts"]["QA-106"][0]["reports"][0]["evidence"] == evs


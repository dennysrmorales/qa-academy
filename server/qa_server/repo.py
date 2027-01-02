"""Save the app's progress document into the tables, and build it back from them.

The app sends and receives its whole progress object (the same shape it keeps in the
browser). Saving replaces every table's rows inside one transaction, so a save is
all-or-nothing. Fields this schema doesn't know are kept in extra_json columns, so
nothing the app sends is ever dropped.
"""

from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timezone
from typing import Any

PROGRESS_KEYS = {
    "lessonsDone", "quizAttempts", "ticketAttempts", "sqlChallengesDone", "widgetsDone",
    "drafts", "xp", "badges", "lastVisited", "streakDays", "lastActiveDate", "settings",
}
SETTINGS_KEYS = {"hintsHidden", "confirmHints"}
ATTEMPT_KEYS = {"ticketId", "verdict", "reports", "criteria", "hintsUsed", "score", "breakdown", "timestamp", "timedOut", "revisedFrom"}
REPORT_KEYS = {"id", "title", "steps", "expected", "actual", "severity", "priority", "category", "area", "evidence"}
EVIDENCE_KEYS = {"kind", "summary", "payload"}
SHOT_KEYS = {"id", "caption"}


def _stored_shots(report: dict) -> list[dict] | None:
    """The report's screenshots if they go in report_screenshots, else None (kept in extra_json as-is)."""
    shots = report.get("screenshots")
    if isinstance(shots, list) and shots and all(isinstance(s, dict) and isinstance(s.get("id"), str) for s in shots):
        return shots
    return None


class VersionConflict(Exception):
    """The save was based on an older copy than the one on the server."""

    def __init__(self, current: int):
        super().__init__(f"Server has version {current}")
        self.current = current


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def _dumps(value: Any) -> str:
    return json.dumps(value, separators=(",", ":"), ensure_ascii=False)


def _extra(obj: dict, known: set[str]) -> str | None:
    rest = {k: v for k, v in obj.items() if k not in known}
    return _dumps(rest) if rest else None


def _loads(text: str | None) -> Any:
    return json.loads(text) if text else None


def server_version(conn: sqlite3.Connection) -> int:
    row = conn.execute("SELECT version FROM profile WHERE id = 1").fetchone()
    return row["version"] if row else 0


# ---------- Save ----------

def save_progress(conn: sqlite3.Connection, progress: dict, base_version: int) -> int:
    """Replace the stored progress. Returns the new version.

    base_version is the version the caller's copy came from. If someone saved in the
    meantime, raises VersionConflict instead of overwriting their work.
    """
    conn.execute("BEGIN IMMEDIATE")
    try:
        current = server_version(conn)
        if base_version != current:
            raise VersionConflict(current)
        now = _now()

        # Keep "first seen" timestamps across saves.
        def first_seen(table: str, key: str, stamp: str) -> dict[str, str]:
            return {r[0]: r[1] for r in conn.execute(f"SELECT {key}, {stamp} FROM {table}")}

        lessons_seen = first_seen("lessons_done", "lesson_id", "completed_at")
        badges_seen = first_seen("badges", "badge_id", "earned_at")
        sql_seen = first_seen("sql_challenges_done", "challenge_id", "completed_at")
        widgets_seen = first_seen("widgets_done", "widget_id", "completed_at")

        for table in ("report_screenshots", "evidence", "report_steps", "bug_reports", "ticket_attempts", "quiz_attempts",
                      "lessons_done", "badges", "sql_challenges_done", "widgets_done", "drafts"):
            conn.execute(f"DELETE FROM {table}")

        settings = progress.get("settings") or {}
        extra: dict[str, Any] = {}
        if top := {k: v for k, v in progress.items() if k not in PROGRESS_KEYS}:
            extra["top"] = top
        if more := {k: v for k, v in settings.items() if k not in SETTINGS_KEYS}:
            extra["settings"] = more
        conn.execute(
            """INSERT INTO profile (id, version, updated_at, xp, streak_days, last_active_date, last_visited,
                                    hints_hidden, confirm_hints, extra_json)
               VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?)
               ON CONFLICT (id) DO UPDATE SET
                 version = excluded.version, updated_at = excluded.updated_at, xp = excluded.xp,
                 streak_days = excluded.streak_days, last_active_date = excluded.last_active_date,
                 last_visited = excluded.last_visited, hints_hidden = excluded.hints_hidden,
                 confirm_hints = excluded.confirm_hints, extra_json = excluded.extra_json""",
            (current + 1, now, progress.get("xp", 0), progress.get("streakDays", 0),
             progress.get("lastActiveDate", ""), progress.get("lastVisited", "/"),
             int(bool(settings.get("hintsHidden", False))), int(bool(settings.get("confirmHints", True))),
             _dumps(extra) if extra else None),
        )

        def insert_list(table: str, key: str, stamp: str, ids: list[str], seen: dict[str, str]) -> None:
            for i, item in enumerate(dict.fromkeys(ids)):  # drop duplicates, keep order
                conn.execute(f"INSERT INTO {table} ({key}, position, {stamp}) VALUES (?, ?, ?)", (item, i, seen.get(item, now)))

        insert_list("lessons_done", "lesson_id", "completed_at", progress.get("lessonsDone", []), lessons_seen)
        insert_list("badges", "badge_id", "earned_at", progress.get("badges", []), badges_seen)
        insert_list("sql_challenges_done", "challenge_id", "completed_at", progress.get("sqlChallengesDone", []), sql_seen)
        insert_list("widgets_done", "widget_id", "completed_at", progress.get("widgetsDone", []), widgets_seen)

        for module_id, scores in (progress.get("quizAttempts") or {}).items():
            for n, score in enumerate(scores, start=1):
                conn.execute("INSERT INTO quiz_attempts (module_id, attempt_no, score) VALUES (?, ?, ?)", (module_id, n, score))

        for ticket_id, attempts in (progress.get("ticketAttempts") or {}).items():
            for n, a in enumerate(attempts, start=1):
                _insert_attempt(conn, ticket_id, n, a)

        for ticket_id, draft in (progress.get("drafts") or {}).items():
            conn.execute("INSERT INTO drafts (ticket_id, started_at, draft_json) VALUES (?, ?, ?)",
                         (ticket_id, draft.get("startedAt", now), _dumps(draft)))

        conn.execute("COMMIT")
        return current + 1
    except BaseException:
        conn.execute("ROLLBACK")
        raise


def _insert_attempt(conn: sqlite3.Connection, ticket_id: str, n: int, a: dict) -> None:
    timed_out = a.get("timedOut")
    extra = {k: v for k, v in a.items() if k not in ATTEMPT_KEYS}
    if a.get("ticketId") not in (None, ticket_id):  # keep an odd ticketId exactly as sent
        extra["ticketId"] = a["ticketId"]
    cur = conn.execute(
        """INSERT INTO ticket_attempts (ticket_id, attempt_no, verdict, score, hints_used, timed_out, revised_from,
                                        submitted_at, breakdown_json, criteria_json, extra_json)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (ticket_id, n, a.get("verdict"), a.get("score", 0), a.get("hintsUsed", 0),
         None if timed_out is None else int(bool(timed_out)), a.get("revisedFrom"),
         a.get("timestamp", ""), _dumps(a.get("breakdown", {})),
         _dumps(a["criteria"]) if "criteria" in a else None,
         _dumps(extra) if extra else None),
    )
    attempt_id = cur.lastrowid
    for pos, r in enumerate(a.get("reports") or []):
        shots = _stored_shots(r)
        rc = conn.execute(
            """INSERT INTO bug_reports (attempt_id, report_key, position, title, expected, actual, severity, priority,
                                        category, area, extra_json)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (attempt_id, r.get("id", ""), pos, r.get("title", ""), r.get("expected", ""), r.get("actual", ""),
             r.get("severity", ""), r.get("priority", ""), r.get("category", ""), r.get("area", ""),
             _extra(r, REPORT_KEYS | ({"screenshots"} if shots else set()))),
        )
        report_id = rc.lastrowid
        for sp, s in enumerate(shots or []):
            conn.execute(
                "INSERT INTO report_screenshots (report_id, position, screenshot_id, caption, extra_json) VALUES (?, ?, ?, ?, ?)",
                (report_id, sp, s["id"], s.get("caption") or "", _extra(s, SHOT_KEYS)),
            )
        for sp, text in enumerate(r.get("steps") or []):
            conn.execute("INSERT INTO report_steps (report_id, position, text) VALUES (?, ?, ?)", (report_id, sp, text))
        # Evidence is a list (several per report); reports saved before that hold a single object.
        ev_all = r.get("evidence")
        ev_list = ev_all if isinstance(ev_all, list) else [ev_all] if ev_all else []
        for ep, ev in enumerate(e for e in ev_list if isinstance(e, dict)):
            conn.execute(
                "INSERT INTO evidence (report_id, position, kind, summary, payload_json, extra_json) VALUES (?, ?, ?, ?, ?, ?)",
                (report_id, ep, ev.get("kind", ""), ev.get("summary", ""),
                 _dumps(ev["payload"]) if "payload" in ev else None, _extra(ev, EVIDENCE_KEYS)),
            )


# ---------- Load ----------

def load_progress(conn: sqlite3.Connection) -> tuple[dict | None, int]:
    """Build the app's progress object from the tables. (None, 0) if nothing was ever saved."""
    profile = conn.execute("SELECT * FROM profile WHERE id = 1").fetchone()
    if not profile:
        return None, 0
    extra = _loads(profile["extra_json"]) or {}

    def ids(table: str, key: str) -> list[str]:
        return [r[0] for r in conn.execute(f"SELECT {key} FROM {table} ORDER BY position")]

    quiz: dict[str, list] = {}
    for r in conn.execute("SELECT module_id, score FROM quiz_attempts ORDER BY module_id, attempt_no"):
        quiz.setdefault(r["module_id"], []).append(r["score"])

    steps: dict[int, list[str]] = {}
    for r in conn.execute("SELECT report_id, text FROM report_steps ORDER BY report_id, position"):
        steps.setdefault(r["report_id"], []).append(r["text"])
    evidence: dict[int, list[dict]] = {}
    for r in conn.execute("SELECT * FROM evidence ORDER BY report_id, position"):
        ev: dict[str, Any] = {"kind": r["kind"], "summary": r["summary"]}
        if r["payload_json"] is not None:
            ev["payload"] = _loads(r["payload_json"])
        ev.update(_loads(r["extra_json"]) or {})
        evidence.setdefault(r["report_id"], []).append(ev)
    shots: dict[int, list[dict]] = {}
    for r in conn.execute("SELECT * FROM report_screenshots ORDER BY report_id, position"):
        shots.setdefault(r["report_id"], []).append({"id": r["screenshot_id"], "caption": r["caption"], **(_loads(r["extra_json"]) or {})})
    reports: dict[int, list[dict]] = {}
    for r in conn.execute("SELECT * FROM bug_reports ORDER BY attempt_id, position"):
        rep: dict[str, Any] = {
            "id": r["report_key"], "title": r["title"], "steps": steps.get(r["id"], []),
            "expected": r["expected"], "actual": r["actual"], "severity": r["severity"],
            "priority": r["priority"], "category": r["category"], "area": r["area"],
        }
        if r["id"] in evidence:
            # One item comes back as an object, as older saves stored it; several as a list.
            evs = evidence[r["id"]]
            rep["evidence"] = evs[0] if len(evs) == 1 else evs
        if r["id"] in shots:
            rep["screenshots"] = shots[r["id"]]
        rep.update(_loads(r["extra_json"]) or {})
        reports.setdefault(r["attempt_id"], []).append(rep)

    attempts: dict[str, list[dict]] = {}
    for r in conn.execute("SELECT * FROM ticket_attempts ORDER BY ticket_id, attempt_no"):
        a: dict[str, Any] = {
            "ticketId": r["ticket_id"], "verdict": r["verdict"], "reports": reports.get(r["id"], []),
            "hintsUsed": r["hints_used"], "score": r["score"], "breakdown": _loads(r["breakdown_json"]) or {},
            "timestamp": r["submitted_at"],
        }
        if r["criteria_json"] is not None:
            a["criteria"] = _loads(r["criteria_json"])
        if r["timed_out"] is not None:
            a["timedOut"] = bool(r["timed_out"])
        if r["revised_from"] is not None:
            a["revisedFrom"] = r["revised_from"]
        a.update(_loads(r["extra_json"]) or {})
        attempts.setdefault(r["ticket_id"], []).append(a)

    drafts = {r["ticket_id"]: _loads(r["draft_json"]) for r in conn.execute("SELECT ticket_id, draft_json FROM drafts")}

    progress: dict[str, Any] = {
        "lessonsDone": ids("lessons_done", "lesson_id"),
        "quizAttempts": quiz,
        "ticketAttempts": attempts,
        "sqlChallengesDone": ids("sql_challenges_done", "challenge_id"),
        "widgetsDone": ids("widgets_done", "widget_id"),
        "drafts": drafts,
        "xp": profile["xp"],
        "badges": ids("badges", "badge_id"),
        "lastVisited": profile["last_visited"],
        "streakDays": profile["streak_days"],
        "lastActiveDate": profile["last_active_date"],
        "settings": {"hintsHidden": bool(profile["hints_hidden"]), "confirmHints": bool(profile["confirm_hints"]),
                     **extra.get("settings", {})},
        **extra.get("top", {}),
    }
    return progress, profile["version"]


# ---------- Read-only queries (for /api/attempts and /api/stats) ----------

def list_attempts(conn: sqlite3.Connection, ticket_id: str | None = None) -> list[dict]:
    sql = """SELECT a.ticket_id, a.attempt_no, a.verdict, a.score, a.hints_used, a.timed_out, a.revised_from,
                    a.submitted_at, COUNT(r.id) AS reports
             FROM ticket_attempts a LEFT JOIN bug_reports r ON r.attempt_id = a.id"""
    args: tuple = ()
    if ticket_id:
        sql += " WHERE a.ticket_id = ?"
        args = (ticket_id,)
    sql += " GROUP BY a.id ORDER BY a.submitted_at DESC, a.ticket_id, a.attempt_no DESC"
    return [
        {"ticketId": r["ticket_id"], "attemptNo": r["attempt_no"], "verdict": r["verdict"], "score": r["score"],
         "hintsUsed": r["hints_used"], "timedOut": bool(r["timed_out"]), "revisedFrom": r["revised_from"],
         "submittedAt": r["submitted_at"], "reports": r["reports"]}
        for r in conn.execute(sql, args)
    ]


def stats(conn: sqlite3.Connection) -> dict:
    one = lambda sql: conn.execute(sql).fetchone()[0]  # noqa: E731
    best = {r[0]: r[1] for r in conn.execute("SELECT ticket_id, MAX(score) FROM ticket_attempts GROUP BY ticket_id ORDER BY ticket_id")}
    quiz_best = {r[0]: r[1] for r in conn.execute("SELECT module_id, MAX(score) FROM quiz_attempts GROUP BY module_id ORDER BY module_id")}
    by_category = {r[0] or "(none)": r[1] for r in conn.execute(
        "SELECT category, COUNT(*) FROM bug_reports GROUP BY category ORDER BY COUNT(*) DESC, category")}
    profile = conn.execute("SELECT xp, streak_days, version, updated_at FROM profile WHERE id = 1").fetchone()
    return {
        "xp": profile["xp"] if profile else 0,
        "streakDays": profile["streak_days"] if profile else 0,
        "lessonsDone": one("SELECT COUNT(*) FROM lessons_done"),
        "quizAttempts": one("SELECT COUNT(*) FROM quiz_attempts"),
        "bestQuizScoreByModule": quiz_best,
        "ticketsAttempted": len(best),
        "ticketAttempts": one("SELECT COUNT(*) FROM ticket_attempts"),
        "averageBestTicketScore": round(sum(best.values()) / len(best), 1) if best else None,
        "bestScoreByTicket": best,
        "bugReportsByCategory": by_category,
        "badges": one("SELECT COUNT(*) FROM badges"),
        "screenshots": one("SELECT COUNT(*) FROM screenshots"),
        "version": profile["version"] if profile else 0,
        "updatedAt": profile["updated_at"] if profile else None,
    }

"""SQLite connection and schema for the QA Academy progress database.

The schema is versioned: MIGRATIONS[n] upgrades a database from version n-1 to n.
Add a new entry (never edit an old one) when the schema needs to change.
"""

from __future__ import annotations

import os
import sqlite3
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]

MIGRATIONS: dict[int, str] = {
    1: """
    -- You. Exactly one row (id = 1). `version` goes up by one on every save,
    -- so an old browser tab can't overwrite newer progress.
    CREATE TABLE profile (
        id               INTEGER PRIMARY KEY CHECK (id = 1),
        version          INTEGER NOT NULL DEFAULT 0,
        updated_at       TEXT,
        xp               INTEGER NOT NULL DEFAULT 0,
        streak_days      INTEGER NOT NULL DEFAULT 0,
        last_active_date TEXT    NOT NULL DEFAULT '',
        last_visited     TEXT    NOT NULL DEFAULT '/',
        hints_hidden     INTEGER NOT NULL DEFAULT 0,
        confirm_hints    INTEGER NOT NULL DEFAULT 1,
        extra_json       TEXT    -- progress fields this schema doesn't know yet, kept as-is
    );

    CREATE TABLE lessons_done (
        lesson_id    TEXT PRIMARY KEY,
        position     INTEGER NOT NULL,
        completed_at TEXT    NOT NULL  -- first time the server saw it done
    );

    CREATE TABLE quiz_attempts (
        id         INTEGER PRIMARY KEY,
        module_id  TEXT    NOT NULL,
        attempt_no INTEGER NOT NULL,
        score      NUMERIC NOT NULL,
        UNIQUE (module_id, attempt_no)
    );

    CREATE TABLE ticket_attempts (
        id             INTEGER PRIMARY KEY,
        ticket_id      TEXT    NOT NULL,
        attempt_no     INTEGER NOT NULL,
        verdict        TEXT,
        score          NUMERIC NOT NULL,
        hints_used     INTEGER NOT NULL DEFAULT 0,
        timed_out      INTEGER,          -- NULL when the attempt didn't record it
        revised_from   INTEGER,          -- attempt_no this one was revised from
        submitted_at   TEXT    NOT NULL,
        breakdown_json TEXT    NOT NULL,
        criteria_json  TEXT,
        extra_json     TEXT,
        UNIQUE (ticket_id, attempt_no)
    );
    CREATE INDEX idx_ticket_attempts_ticket ON ticket_attempts (ticket_id);

    CREATE TABLE bug_reports (
        id         INTEGER PRIMARY KEY,
        attempt_id INTEGER NOT NULL REFERENCES ticket_attempts (id) ON DELETE CASCADE,
        report_key TEXT    NOT NULL,     -- the app's own id for the report
        position   INTEGER NOT NULL,
        title      TEXT    NOT NULL DEFAULT '',
        expected   TEXT    NOT NULL DEFAULT '',
        actual     TEXT    NOT NULL DEFAULT '',
        severity   TEXT    NOT NULL DEFAULT '',
        priority   TEXT    NOT NULL DEFAULT '',
        category   TEXT    NOT NULL DEFAULT '',
        area       TEXT    NOT NULL DEFAULT '',
        extra_json TEXT
    );
    CREATE INDEX idx_bug_reports_attempt ON bug_reports (attempt_id);

    CREATE TABLE report_steps (
        report_id INTEGER NOT NULL REFERENCES bug_reports (id) ON DELETE CASCADE,
        position  INTEGER NOT NULL,
        text      TEXT    NOT NULL,
        PRIMARY KEY (report_id, position)
    );

    -- Attachments on a report: network requests and SQL results today, screenshots next.
    CREATE TABLE evidence (
        id           INTEGER PRIMARY KEY,
        report_id    INTEGER NOT NULL REFERENCES bug_reports (id) ON DELETE CASCADE,
        position     INTEGER NOT NULL,
        kind         TEXT    NOT NULL,
        summary      TEXT    NOT NULL DEFAULT '',
        payload_json TEXT,
        extra_json   TEXT
    );
    CREATE INDEX idx_evidence_report ON evidence (report_id);

    CREATE TABLE badges (
        badge_id  TEXT PRIMARY KEY,
        position  INTEGER NOT NULL,
        earned_at TEXT    NOT NULL
    );

    CREATE TABLE sql_challenges_done (
        challenge_id TEXT PRIMARY KEY,
        position     INTEGER NOT NULL,
        completed_at TEXT    NOT NULL
    );

    CREATE TABLE widgets_done (
        widget_id    TEXT PRIMARY KEY,
        position     INTEGER NOT NULL,
        completed_at TEXT    NOT NULL
    );

    -- Labs in progress. Changes on every keystroke and is replaced by a real
    -- attempt on submit, so it's kept as one JSON document per ticket.
    CREATE TABLE drafts (
        ticket_id  TEXT PRIMARY KEY,
        started_at TEXT NOT NULL,
        draft_json TEXT NOT NULL
    );
    """,
    2: """
    -- Screenshots you uploaded. The image itself is a file: data/evidence/<id>.webp.
    -- `id` is random and never changes, so a report points at a screenshot by this id,
    -- not by a ticket_attempts/bug_reports row id (those are renumbered on every save).
    CREATE TABLE screenshots (
        id          TEXT    PRIMARY KEY,
        mime        TEXT    NOT NULL,
        bytes       INTEGER NOT NULL,
        uploaded_at TEXT    NOT NULL
    );

    -- Which screenshots each submitted bug report has, in order. Rebuilt on every save
    -- like bug_reports. No foreign key to screenshots: an imported backup can name an
    -- image this computer doesn't have, and the app shows a placeholder for it.
    CREATE TABLE report_screenshots (
        report_id     INTEGER NOT NULL REFERENCES bug_reports (id) ON DELETE CASCADE,
        position      INTEGER NOT NULL,
        screenshot_id TEXT    NOT NULL,
        caption       TEXT    NOT NULL DEFAULT '',
        extra_json    TEXT,
        PRIMARY KEY (report_id, position)
    );
    CREATE INDEX idx_report_screenshots_shot ON report_screenshots (screenshot_id);
    """,
}

SCHEMA_VERSION = max(MIGRATIONS)


def data_dir() -> Path:
    """Where the database lives. Override with QA_DATA_DIR (tests, deployment)."""
    return Path(os.environ.get("QA_DATA_DIR", REPO_ROOT / "data"))


def db_path() -> Path:
    return data_dir() / "qa-academy.db"


def evidence_dir() -> Path:
    """Where screenshot files live (next to the database, so backing up data/ covers both)."""
    return data_dir() / "evidence"


def connect(path: Path | None = None) -> sqlite3.Connection:
    path = path or db_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    # isolation_level=None: we open transactions ourselves (BEGIN IMMEDIATE) so a
    # save is all-or-nothing and two saves can't interleave.
    conn = sqlite3.connect(path, isolation_level=None, timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA journal_mode = WAL")
    migrate(conn)
    return conn


def current_version(conn: sqlite3.Connection) -> int:
    return conn.execute("PRAGMA user_version").fetchone()[0]


def migrate(conn: sqlite3.Connection) -> None:
    """Bring the schema up to SCHEMA_VERSION, one migration at a time."""
    version = current_version(conn)
    while version < SCHEMA_VERSION:
        version += 1
        conn.execute("BEGIN IMMEDIATE")
        try:
            # Run statement by statement: executescript() would commit halfway.
            for statement in _statements(MIGRATIONS[version]):
                conn.execute(statement)
            conn.execute(f"PRAGMA user_version = {version}")
            conn.execute("COMMIT")
        except Exception:
            conn.execute("ROLLBACK")
            raise


def _statements(script: str) -> list[str]:
    """Split a migration script into statements (no semicolons inside our SQL strings)."""
    lines = [line.split("--", 1)[0] for line in script.splitlines()]
    return [s.strip() for s in "\n".join(lines).split(";") if s.strip()]

"""Screenshots attached to bug reports: upload, serve, list, and clean up.

An upload stores the image as data/evidence/<id>.webp and a row in `screenshots`. A bug
report (in a draft or a submitted attempt) points at it by that id. The id is random and
never changes, so the link survives saves, which renumber the attempt and report rows.

Screenshots no report or draft uses any more (the report was deleted, the attempt was
discarded, progress was reset) are deleted after each save. Fresh uploads get a grace
period first (60 minutes): the app uploads the image when you capture it, but the draft
only names it once you save the report.
"""

from __future__ import annotations

import json
import os
import re
import secrets
import sqlite3
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

from . import db

MIME = "image/webp"
MAX_BYTES = 2 * 1024 * 1024  # 2 MB per image
MAX_PER_REPORT = 6
# How long a fresh upload is kept while nothing uses it yet (a report form can stay open a
# while after a capture). Set QA_SCREENSHOT_GRACE_MINUTES=0 to see cleanup straight away.
ORPHAN_GRACE: timedelta | None = None
DEFAULT_GRACE_MINUTES = 60
ID_PATTERN = re.compile(r"^[0-9a-f]{32}$")


class BadImage(Exception):
    """The upload was refused. `status` is the HTTP status to answer with."""

    def __init__(self, status: int, detail: str):
        super().__init__(detail)
        self.status = status
        self.detail = detail


def _stamp(t: datetime) -> str:
    return t.astimezone(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def is_webp(data: bytes) -> bool:
    """A WebP file starts with 'RIFF', 4 size bytes, then 'WEBP'."""
    return len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP"


def file_path(shot_id: str) -> Path | None:
    """The image file for an id, or None if the id isn't one we could have made."""
    if not ID_PATTERN.match(shot_id):
        return None
    return db.evidence_dir() / f"{shot_id}.webp"


def store(conn: sqlite3.Connection, data: bytes, content_type: str | None) -> dict[str, Any]:
    """Check and save an uploaded image. Raises BadImage when it's refused."""
    ctype = (content_type or "").split(";", 1)[0].strip().lower()
    if ctype != MIME:
        raise BadImage(415, f"Send a WebP image with Content-Type: {MIME} (got {ctype or 'no Content-Type'}).")
    if not data:
        raise BadImage(400, "The body is empty: send the image bytes as the request body.")
    if len(data) > MAX_BYTES:
        raise BadImage(413, f"The image is {len(data):,} bytes. The limit is {MAX_BYTES:,} bytes (2 MB).")
    if not is_webp(data):
        raise BadImage(415, "That isn't a WebP image: the bytes don't start with RIFF....WEBP.")

    shot_id = secrets.token_hex(16)
    path = file_path(shot_id)
    assert path is not None
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    uploaded_at = _stamp(datetime.now(timezone.utc))
    try:
        conn.execute("INSERT INTO screenshots (id, mime, bytes, uploaded_at) VALUES (?, ?, ?, ?)",
                     (shot_id, MIME, len(data), uploaded_at))
    except Exception:
        path.unlink(missing_ok=True)
        raise
    return {"id": shot_id, "url": f"/api/screenshots/{shot_id}", "mime": MIME, "bytes": len(data), "uploadedAt": uploaded_at}


def _ids_in_reports(reports: Any) -> set[str]:
    ids: set[str] = set()
    for rep in reports if isinstance(reports, list) else []:
        for s in (rep.get("screenshots") if isinstance(rep, dict) else None) or []:
            if isinstance(s, dict) and isinstance(s.get("id"), str):
                ids.add(s["id"])
    return ids


def _ids_in_session(obj: Any) -> set[str]:
    """Screenshot ids in the notes of an exploratory session (a draft's or an attempt's)."""
    session = obj.get("session") if isinstance(obj, dict) else None
    return _ids_in_reports(session.get("notes")) if isinstance(session, dict) else set()


def _ids_in_drafts(conn: sqlite3.Connection) -> set[str]:
    ids: set[str] = set()
    for (draft_json,) in conn.execute("SELECT draft_json FROM drafts"):
        draft = json.loads(draft_json) or {}
        # The report open in the form (autosaved) counts too.
        ids |= _ids_in_reports(draft.get("reports")) | _ids_in_reports([draft.get("openReport")]) | _ids_in_session(draft)
    return ids


def referenced_ids(conn: sqlite3.Connection) -> set[str]:
    """Every screenshot id a submitted report, a draft report or a session note uses."""
    ids = {r[0] for r in conn.execute("SELECT screenshot_id FROM report_screenshots")}
    ids |= _ids_in_drafts(conn)
    # Session notes of submitted attempts live in the attempt's extra_json.
    for (extra_json,) in conn.execute("SELECT extra_json FROM ticket_attempts WHERE extra_json IS NOT NULL"):
        ids |= _ids_in_session(json.loads(extra_json))
    return ids


def grace() -> timedelta:
    if ORPHAN_GRACE is not None:
        return ORPHAN_GRACE
    try:
        return timedelta(minutes=float(os.environ.get("QA_SCREENSHOT_GRACE_MINUTES", DEFAULT_GRACE_MINUTES)))
    except ValueError:
        return timedelta(minutes=DEFAULT_GRACE_MINUTES)


def cleanup(conn: sqlite3.Connection, now: datetime | None = None) -> list[str]:
    """Delete screenshots nothing uses, once they're older than the grace period. Returns their ids."""
    cutoff = _stamp((now or datetime.now(timezone.utc)) - grace())
    conn.execute("BEGIN IMMEDIATE")
    try:
        used = referenced_ids(conn)
        unused = [r[0] for r in conn.execute("SELECT id FROM screenshots WHERE uploaded_at < ?", (cutoff,)) if r[0] not in used]
        for shot_id in unused:
            conn.execute("DELETE FROM screenshots WHERE id = ?", (shot_id,))
        conn.execute("COMMIT")
    except BaseException:
        conn.execute("ROLLBACK")
        raise
    for shot_id in unused:  # files go after the commit, so a failed commit never loses an image
        path = file_path(shot_id)
        if path:
            path.unlink(missing_ok=True)
    return unused


def problems_in(progress: dict) -> str | None:
    """Why a progress document's screenshots can't be saved, or None if they're fine."""
    def check(where: str, reports: Any) -> str | None:
        for rep in reports if isinstance(reports, list) else []:
            shots = rep.get("screenshots") if isinstance(rep, dict) else None
            if shots is None:
                continue
            title = (rep.get("title") or "untitled").strip() or "untitled"
            if not isinstance(shots, list):
                return f'{where}, report "{title}": screenshots must be a list.'
            if len(shots) > MAX_PER_REPORT:
                return f'{where}, report "{title}": {len(shots)} screenshots. The limit is {MAX_PER_REPORT} per report.'
            for s in shots:
                if not isinstance(s, dict) or not isinstance(s.get("id"), str) or not s["id"]:
                    return f'{where}, report "{title}": each screenshot needs an "id" (text).'
                if "caption" in s and not isinstance(s["caption"], str):
                    return f'{where}, report "{title}": a screenshot caption must be text.'
        return None

    for ticket_id, attempts in (progress.get("ticketAttempts") or {}).items():
        for n, a in enumerate(attempts, start=1):
            if msg := check(f"{ticket_id} attempt {n}", a.get("reports")):
                return msg
    for ticket_id, draft in (progress.get("drafts") or {}).items():
        if msg := check(f"{ticket_id} draft", draft.get("reports")):
            return msg
    return None


def list_all(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    """Every stored screenshot, newest first, with the submitted reports that use it."""
    in_drafts = _ids_in_drafts(conn)
    shots: dict[str, dict[str, Any]] = {}
    for r in conn.execute(
        """SELECT s.id, s.bytes, s.uploaded_at, a.ticket_id, a.attempt_no, b.title, rs.caption
           FROM screenshots s
           LEFT JOIN report_screenshots rs ON rs.screenshot_id = s.id
           LEFT JOIN bug_reports b ON b.id = rs.report_id
           LEFT JOIN ticket_attempts a ON a.id = b.attempt_id
           ORDER BY s.uploaded_at DESC, s.id, a.ticket_id, a.attempt_no"""
    ):
        shot = shots.setdefault(r["id"], {
            "id": r["id"], "url": f"/api/screenshots/{r['id']}", "bytes": r["bytes"], "uploadedAt": r["uploaded_at"],
            "inDraft": r["id"] in in_drafts, "usedIn": [],
        })
        if r["ticket_id"] is not None:
            shot["usedIn"].append({"ticketId": r["ticket_id"], "attemptNo": r["attempt_no"], "reportTitle": r["title"], "caption": r["caption"]})
    return list(shots.values())

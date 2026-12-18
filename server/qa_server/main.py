"""QA Academy local server: stores your progress in SQLite and, after `npm run build`,
serves the app itself. Interactive API docs at /docs.

Run (from the repo root):  npm run dev     (app + server)
                           npm start       (build, then this server alone on one address)
"""

from __future__ import annotations

import sqlite3
from collections.abc import Iterator
from typing import Any

from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel, ConfigDict, Field

from . import db, repo

app = FastAPI(
    title="QA Academy server",
    version="1.0.0",
    description="Stores your QA Academy progress in a local SQLite database.",
)


def get_conn() -> Iterator[sqlite3.Connection]:
    conn = db.connect()
    try:
        yield conn
    finally:
        conn.close()


# ---------- Models (field names match the app's TypeScript types) ----------

class Settings(BaseModel):
    model_config = ConfigDict(extra="allow")
    hintsHidden: bool = False
    confirmHints: bool = True


class Progress(BaseModel):
    """Everything the app saves. Unknown fields are accepted and stored as-is."""

    model_config = ConfigDict(extra="allow")
    lessonsDone: list[str] = []
    quizAttempts: dict[str, list[int | float]] = {}
    ticketAttempts: dict[str, list[dict[str, Any]]] = {}
    sqlChallengesDone: list[str] = []
    widgetsDone: list[str] = []
    drafts: dict[str, dict[str, Any]] = {}
    xp: int = 0
    badges: list[str] = []
    lastVisited: str = "/"
    streakDays: int = 0
    lastActiveDate: str = ""
    settings: Settings = Field(default_factory=Settings)


class SaveRequest(BaseModel):
    progress: Progress
    baseVersion: int = Field(ge=0, description="The version your copy came from (0 if the server had nothing).")


class ProgressResponse(BaseModel):
    progress: dict[str, Any] | None
    version: int


class SaveResponse(BaseModel):
    version: int


class ConflictResponse(BaseModel):
    detail: str
    version: int


# ---------- API ----------

@app.get("/api/health", tags=["server"])
def health(conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    return {"ok": True, "schemaVersion": db.current_version(conn), "database": str(db.db_path())}


@app.get("/api/progress", response_model=ProgressResponse, tags=["progress"])
def get_progress(conn: sqlite3.Connection = Depends(get_conn)) -> ProgressResponse:
    """Your whole progress, built from the tables. `progress` is null until the first save."""
    progress, version = repo.load_progress(conn)
    return ProgressResponse(progress=progress, version=version)


@app.put(
    "/api/progress",
    response_model=SaveResponse,
    responses={409: {"model": ConflictResponse, "description": "Someone saved a newer copy since yours"}},
    tags=["progress"],
)
def put_progress(body: SaveRequest, conn: sqlite3.Connection = Depends(get_conn)) -> SaveResponse | JSONResponse:
    """Replace your progress. `baseVersion` must match the server's version, so an old tab can't
    overwrite newer progress; on a mismatch you get 409 with the current version."""
    data = body.progress.model_dump(mode="json")
    try:
        version = repo.save_progress(conn, data, body.baseVersion)
    except repo.VersionConflict as e:
        return JSONResponse(status_code=409, content={"detail": "Your copy is out of date: reload the latest progress first.", "version": e.current})
    return SaveResponse(version=version)


@app.get("/api/attempts", tags=["read-only"])
def get_attempts(ticket_id: str | None = Query(None, description="e.g. QA-106"), conn: sqlite3.Connection = Depends(get_conn)) -> list[dict[str, Any]]:
    """Every lab submission, newest first. Filter with ?ticket_id=QA-106."""
    return repo.list_attempts(conn, ticket_id)


@app.get("/api/stats", tags=["read-only"])
def get_stats(conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Totals and best scores, computed with SQL from your progress."""
    return repo.stats(conn)


@app.api_route("/api/{rest:path}", methods=["GET", "POST", "PUT", "PATCH", "DELETE"], include_in_schema=False)
def api_not_found(rest: str) -> None:
    raise HTTPException(status_code=404, detail=f"No such endpoint: /api/{rest}")


# ---------- The built app (after `npm run build`) ----------

DIST = db.REPO_ROOT / "dist"


@app.get("/{path:path}", include_in_schema=False)
def spa(path: str) -> FileResponse:
    if not (DIST / "index.html").exists():
        raise HTTPException(status_code=404, detail="The app isn't built. Run `npm start`, or use `npm run dev` while developing.")
    file = (DIST / path).resolve()
    if path and file.is_file() and DIST.resolve() in file.parents:
        return FileResponse(file)
    return FileResponse(DIST / "index.html")  # client-side routes like /lab/QA-102

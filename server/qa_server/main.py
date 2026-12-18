"""QA Academy local server: stores your progress in SQLite and, after `npm run build`,
serves the app itself. Interactive API docs at /docs.

Run (from the repo root):  npm run dev     (app + server)
                           npm start       (build, then this server alone on one address)
"""

from __future__ import annotations

import sqlite3
from collections.abc import Iterator
from typing import Any

import logging

from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel, ConfigDict, Field

from . import db, repo, screenshots

log = logging.getLogger("qa_server")

app = FastAPI(
    title="QA Academy server",
    version="2.0.0",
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


class ErrorResponse(BaseModel):
    detail: str


class ScreenshotUploaded(BaseModel):
    id: str
    url: str
    mime: str
    bytes: int
    uploadedAt: str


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
    responses={
        409: {"model": ConflictResponse, "description": "Someone saved a newer copy since yours"},
        422: {"description": "The body is malformed, or a report has more than 6 screenshots"},
    },
    tags=["progress"],
)
def put_progress(body: SaveRequest, conn: sqlite3.Connection = Depends(get_conn)) -> SaveResponse | JSONResponse:
    """Replace your progress. `baseVersion` must match the server's version, so an old tab can't
    overwrite newer progress; on a mismatch you get 409 with the current version. Screenshots
    no report uses any more are deleted afterwards."""
    data = body.progress.model_dump(mode="json")
    if problem := screenshots.problems_in(data):
        return JSONResponse(status_code=422, content={"detail": problem})
    try:
        version = repo.save_progress(conn, data, body.baseVersion)
    except repo.VersionConflict as e:
        return JSONResponse(status_code=409, content={"detail": "Your copy is out of date: reload the latest progress first.", "version": e.current})
    try:
        screenshots.cleanup(conn)
    except Exception:  # the save itself worked; cleanup runs again after the next one
        log.exception("Screenshot cleanup failed")
    return SaveResponse(version=version)


@app.post(
    "/api/screenshots",
    status_code=201,
    response_model=ScreenshotUploaded,
    responses={
        400: {"model": ErrorResponse, "description": "Empty body"},
        413: {"model": ErrorResponse, "description": "Bigger than 2 MB"},
        415: {"model": ErrorResponse, "description": "Not a WebP image"},
    },
    openapi_extra={"requestBody": {"required": True, "content": {"image/webp": {"schema": {"type": "string", "format": "binary"}}}}},
    tags=["screenshots"],
)
async def upload_screenshot(request: Request) -> ScreenshotUploaded | JSONResponse:
    """Upload one screenshot: the raw WebP bytes as the body, with `Content-Type: image/webp`
    (in Postman: Body → binary). Up to 2 MB. Answers 201 with the new screenshot's id; put
    that id in a bug report's `screenshots` list to attach it."""
    data = await request.body()
    # Opened here, not with Depends(get_conn): an async endpoint runs on a different thread
    # from sync dependencies, and a SQLite connection must stay on the thread that made it.
    conn = db.connect()
    try:
        shot = screenshots.store(conn, data, request.headers.get("content-type"))
    except screenshots.BadImage as e:
        return JSONResponse(status_code=e.status, content={"detail": e.detail})
    finally:
        conn.close()
    return ScreenshotUploaded(**shot)


@app.get("/api/screenshots", tags=["screenshots"])
def list_screenshots(conn: sqlite3.Connection = Depends(get_conn)) -> list[dict[str, Any]]:
    """Every stored screenshot, newest first, with the submitted reports that use it (ticket,
    attempt number, report title) and whether a draft uses it."""
    return screenshots.list_all(conn)


@app.get(
    "/api/screenshots/{shot_id}",
    response_class=FileResponse,
    responses={200: {"content": {"image/webp": {}}}, 404: {"model": ErrorResponse}},
    tags=["screenshots"],
)
def get_screenshot(shot_id: str) -> FileResponse:
    """The image itself."""
    path = screenshots.file_path(shot_id)
    if not path or not path.is_file():
        raise HTTPException(status_code=404, detail=f"No screenshot with id {shot_id}")
    # An id always names the same image, so the browser can keep it.
    return FileResponse(path, media_type=screenshots.MIME, headers={"Cache-Control": "private, max-age=31536000, immutable"})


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

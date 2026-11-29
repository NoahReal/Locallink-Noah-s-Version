"""FastAPI entry point.  Dev:  uvicorn app.main:app --reload --port 8001  (from /backend)

In production-style runs (`npm run build` in /frontend first), the built SPA is served from /.
"""
import asyncio
import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlmodel import Session, select

from .config import APP_NAME, DB_PATH, DEMO_RESET_HOURS
from .db import engine, init_db
from .models import User
from .routers import admin, auth, customer, team

async def _reset_loop(hours: float) -> None:
    """Public demo: visitors can edit deals and plans, so rebuild the synthetic data on a timer."""
    from .seed.seed import seed
    while True:
        await asyncio.sleep(hours * 3600)
        try:
            await asyncio.to_thread(seed)
            log.info("Demo data reset")
        except Exception:  # never take the site down over a reset
            log.exception("Demo reset failed")


def _schema_outdated() -> bool:
    """True if the on-disk demo DB is missing a table or column the current code expects."""
    from sqlalchemy import inspect
    from sqlmodel import SQLModel
    insp = inspect(engine)
    for table in SQLModel.metadata.sorted_tables:
        if not insp.has_table(table.name):
            return True
        have = {c["name"] for c in insp.get_columns(table.name)}
        if any(c.name not in have for c in table.columns):
            return True
    return False


@asynccontextmanager
async def lifespan(_: FastAPI):
    stale = DB_PATH.exists() and _schema_outdated()
    init_db()
    with Session(engine) as s:
        empty = stale or s.exec(select(User)).first() is None
    if stale:
        log.info("Demo database is from an older version; rebuilding the synthetic data")
    if empty:  # first run (or older schema): build the synthetic demo database automatically
        from .seed.seed import seed
        seed()
    task = asyncio.create_task(_reset_loop(DEMO_RESET_HOURS)) if DEMO_RESET_HOURS > 0 else None
    yield
    if task:
        task.cancel()


log = logging.getLogger("family_table")

app = FastAPI(title=f"{APP_NAME} API", version="0.1.0", lifespan=lifespan)
app.include_router(auth.router)
app.include_router(customer.router)
app.include_router(team.router)
app.include_router(admin.router)


@app.get("/api/health")
def health():
    return {"ok": True, "app": APP_NAME, "db": str(DB_PATH.name)}


DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if DIST.exists():
    app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")
    if (DIST / "img").exists():
        app.mount("/img", StaticFiles(directory=DIST / "img"), name="img")

    @app.get("/{path:path}", include_in_schema=False)
    def spa(path: str):
        f = DIST / path
        if path and f.is_file():
            return FileResponse(f)
        return FileResponse(DIST / "index.html")

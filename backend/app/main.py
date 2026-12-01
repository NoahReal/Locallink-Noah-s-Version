"""FastAPI entry point.  Dev:  uvicorn app.main:app --reload --port 8001  (from /backend)

In production-style runs (`npm run build` in /frontend first), the built SPA is served from /.
"""
import asyncio
import logging
import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from sqlmodel import Session, select

from .config import APP_NAME, DB_PATH, DEMO_RESET_HOURS, JWT_SECRET_FROM_ENV
from .db import engine, init_db
from .models import User
from .routers import admin, assistant, auth, customer, team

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
    # the recipe library grew: rebuild the demo data so the new recipes (and their plans) appear
    from sqlalchemy import text
    from .seed.data import MORE_RECIPES, RECIPES
    with engine.connect() as c:
        n = c.execute(text("select count(*) from recipe")).scalar() or 0
    return n < len(RECIPES) + len(MORE_RECIPES)


def _sync_recipe_text() -> None:
    """Recipe names and steps follow the code without rebuilding the demo database (keys never change)."""
    from .models import Recipe
    from .seed.data import MORE_RECIPES, RECIPES
    want = {r[1]: (r[2], r[11]) for r in [("dinner", *x) for x in RECIPES] + MORE_RECIPES}
    with Session(engine) as s:
        changed = 0
        for r in s.exec(select(Recipe)).all():
            title, steps = want.get(r.key, (r.title, r.steps))
            if (r.title, r.steps) != (title, steps):
                r.title, r.steps = title, steps
                s.add(r)
                changed += 1
        if changed:
            s.commit()
            log.info("Updated the text of %d recipes", changed)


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
    else:
        from .maintenance import purge_guests
        _sync_recipe_text()
        with Session(engine) as s:
            removed = purge_guests(s)
        if removed:
            log.info("Removed %d expired guest accounts", removed)
    if not JWT_SECRET_FROM_ENV:
        log.warning("JWT_SECRET is not set: using a random secret for this run (sessions reset on restart)")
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
app.include_router(assistant.router)


@app.middleware("http")
async def french_data(request, call_next):
    """X-Lang: fr -> recipe, product and plan text in French (see app/i18n/translate.py)."""
    response = await call_next(request)
    if request.headers.get("x-lang") != "fr" or not request.url.path.startswith("/api") \
            or "application/json" not in response.headers.get("content-type", ""):
        return response
    import json

    from .i18n.translate import to_french
    body = b"".join([chunk async for chunk in response.body_iterator])
    try:
        data = to_french(json.loads(body))
    except Exception:  # never break a response over a translation
        log.exception("French translation failed for %s", request.url.path)
        data = None
    out = Response(body, status_code=response.status_code, media_type="application/json") if data is None \
        else JSONResponse(data, status_code=response.status_code)
    skip = {b"content-length", b"content-type"}
    out.raw_headers.extend((k, v) for k, v in response.raw_headers if k.lower() not in skip)
    return out


@app.get("/api/health")
def health():
    return {"ok": True, "app": APP_NAME, "db": str(DB_PATH.name)}


# ---------------------------------------------------------------- built frontend (single-service deploys)
# `npm run build` in /frontend writes the React app to frontend/dist. When it exists, this app serves it:
#   /assets/*, /img/*        -> static files
#   /favicon.svg etc.        -> top-level files in dist
#   any other non-API path   -> index.html (client-side routing)
# /api/*, /docs, /redoc and /openapi.json are registered before the catch-all, so they keep working,
# and unknown /api paths still return a JSON 404 instead of the web page.
DIST = Path(os.getenv("FRONTEND_DIST", Path(__file__).resolve().parents[2] / "frontend" / "dist")).resolve()
RESERVED = ("api", "docs", "redoc", "openapi.json")

if (DIST / "index.html").is_file():
    if (DIST / "assets").is_dir():
        app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")
    if (DIST / "img").is_dir():
        app.mount("/img", StaticFiles(directory=DIST / "img"), name="img")

    @app.get("/{path:path}", include_in_schema=False)
    def spa(path: str):
        if path.split("/", 1)[0] in RESERVED:
            raise HTTPException(404, "Not found")
        if path:
            f = (DIST / path).resolve()
            if f.is_relative_to(DIST) and f.is_file():  # never serve files outside dist
                return FileResponse(f)
        return FileResponse(DIST / "index.html", headers={"Cache-Control": "no-cache"})
else:
    log.warning("Frontend build not found at %s; serving the API only (run `npm run build` in frontend/)", DIST)

    @app.get("/", include_in_schema=False)
    def root():
        return JSONResponse({"ok": True, "app": APP_NAME, "api_docs": "/docs",
                             "note": "Frontend not built. Run `npm run build` in frontend/."})

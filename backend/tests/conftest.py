import os
import tempfile
from pathlib import Path

# isolated database for the test run (must be set before the app is imported)
_tmp = tempfile.mkdtemp()
os.environ["DB_PATH"] = os.path.join(_tmp, "test.db")
os.environ["AI_SUMMARY"] = "off"

# a tiny stand-in for the built frontend (frontend/dist), so SPA serving is tested without npm
_dist = Path(_tmp) / "dist"
(_dist / "assets").mkdir(parents=True)
(_dist / "index.html").write_text("<!doctype html><title>spa-index</title>")
(_dist / "assets" / "app.js").write_text("console.log('ok')")
(_dist / "favicon.svg").write_text("<svg/>")
Path(_tmp, "secret.txt").write_text("outside dist")
os.environ["FRONTEND_DIST"] = str(_dist)

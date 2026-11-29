"""The built frontend is served from / without shadowing the API or the API docs."""
from fastapi.testclient import TestClient

from app.main import app


def test_spa_routes_and_api_coexist():
    with TestClient(app) as c:
        assert "spa-index" in c.get("/").text
        assert "spa-index" in c.get("/plan").text            # client-side route -> index.html
        assert "spa-index" in c.get("/admin/deals").text     # nested client route
        assert c.get("/assets/app.js").text == "console.log('ok')"
        assert c.get("/favicon.svg").text == "<svg/>"
        assert c.get("/api/health").json()["ok"] is True
        assert c.get("/openapi.json").json()["info"]["title"]
        assert "swagger" in c.get("/docs").text.lower()
        r = c.get("/api/does-not-exist")
        assert r.status_code == 404 and r.headers["content-type"].startswith("application/json")
        assert c.get("/docs/nope").status_code == 404


def test_spa_never_serves_files_outside_dist():
    with TestClient(app) as c:
        for p in ["/../secret.txt", "/%2e%2e/secret.txt", "/assets/../../secret.txt"]:
            assert "outside dist" not in c.get(p).text

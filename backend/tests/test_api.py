"""End-to-end smoke test across all three roles on a freshly seeded database."""
from fastapi.testclient import TestClient

from app.main import app
from app.seed.seed import seed


def login(c, email, pw):
    r = c.post("/api/auth/login", json={"email": email, "password": pw})
    assert r.status_code == 200, r.text
    return r.json()


def test_customer_teammate_admin_flow():
    seed(n_synthetic=30)
    with TestClient(app) as c:
        me = login(c, "priya@demo.ca", "demo1234")
        assert me["role"] == "customer" and me["onboarded"]
        plan = c.post("/api/plans/generate", json={}).json()
        assert len(plan["meals"]) == 5
        # peanut allergy: no peanut-containing ingredient anywhere in the plan
        for m in plan["meals"]:
            assert all(i["key"] != "peanut_butter" for i in m["ingredients"])
        s = c.post(f"/api/plans/{plan['id']}/summary").json()
        assert s["source"] == "template" and len(s["text"]) > 40
        lst = c.get(f"/api/plans/{plan['id']}/list").json()
        item = lst["groups"][0]["items"][0]
        miss = c.post(f"/api/list/{item['id']}/missing").json()
        assert miss["reported"]
        assert c.get("/api/tonight").status_code == 200
        assert c.get("/api/deals").json()["deals"]
        swapped = c.post(f"/api/plans/{plan['id']}/meals/0/swap").json()
        assert swapped["meals"][1]["recipe"]["id"] == plan["meals"][1]["recipe"]["id"]
        # customers can't reach admin or teammate APIs
        assert c.get("/api/admin/overview").status_code == 403
        assert c.get("/api/team/restock").status_code == 403

        login(c, "jordan@demo.ca", "team1234")
        q = c.get("/api/team/restock").json()["queue"]
        assert q and q[0]["priority"] >= q[-1]["priority"]
        assert c.get("/api/team/demand").status_code == 200
        md = c.get("/api/team/markdowns").json()
        r = c.post("/api/team/markdowns", json={"product_id": md["perishables"][0]["id"], "pct_off": 40})
        assert r.status_code == 200
        assert c.get("/api/admin/overview").status_code == 403

        login(c, "admin@demo.ca", "admin1234")
        ov = c.get("/api/admin/overview").json()
        assert ov["kpis"]["plans_total"] > 0
        ver = c.get("/api/admin/verification").json()
        assert ver
        tag = ver[0]["tags"][0]["id"]
        assert c.post(f"/api/admin/verification/{tag}", json={"approve": True}).json()["ok"]
        imp = c.post("/api/admin/deals/import", content="product_key,type,deal_price\ncarrots,flyer,1.99\nnope,flyer,1\n",
                     headers={"content-type": "text/plain"}).json()
        assert imp["created"] == 1 and len(imp["errors"]) == 1
        assert c.post("/api/admin/rotate-week").json()["ok"]


def test_guest_gets_a_ready_week_in_one_call():
    seed(n_synthetic=10)
    with TestClient(app) as c:
        me = c.post("/api/auth/guest").json()
        assert me["guest"] and me["role"] == "customer" and me["onboarded"]
        plan = c.get("/api/plans/current").json()
        assert plan and len(plan["meals"]) == 5
        assert plan["household"]["allergens"] == ["peanut"]
        # guests can't sign in with a password
        assert c.post("/api/auth/login", json={"email": me["email"], "password": "!"}).status_code == 401


def test_recipe_browser_flags_unsafe_recipes():
    seed(n_synthetic=5)
    with TestClient(app) as c:
        c.post("/api/auth/guest")
        data = c.get("/api/recipes").json()
        assert len(data["recipes"]) == 38
        peanut = next(r for r in data["recipes"] if r["key"] == "peanut_noodles")
        # peanut butter is swapped for sunflower butter, so it still fits, with the swap shown
        assert peanut["fits"] and any("Sunflower" in s for s in peanut["swaps"])
        assert any(not r["fits"] for r in data["recipes"])  # e.g. cook time over 35 min

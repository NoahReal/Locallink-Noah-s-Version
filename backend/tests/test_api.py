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
        assert len([r for r in data["recipes"] if r["meal"] == "dinner"]) >= 100
        assert {r["meal"] for r in data["recipes"]} == {"dinner", "breakfast", "lunch", "snack"}
        peanut = next(r for r in data["recipes"] if r["key"] == "peanut_noodles")
        # peanut butter is swapped for sunflower butter, so it still fits, with the swap shown
        assert peanut["fits"] and any("Sunflower" in s for s in peanut["swaps"])
        assert any(not r["fits"] for r in data["recipes"])  # e.g. cook time over 35 min


def test_full_week_and_feedback():
    seed(n_synthetic=5)
    with TestClient(app) as c:
        c.post("/api/auth/guest")
        plan = c.get("/api/plans/current").json()
        slots = {e["slot"] for e in plan["extras"]}
        assert slots == {"breakfast", "lunch", "snack"}
        assert set(plan["budgets"]) == {"dinner", "breakfast", "lunch", "snack"}
        assert abs(sum(plan["budgets"].values()) - plan["budget"]) < 0.05
        covered = sorted(d for e in plan["extras"] if e["slot"] == "breakfast" for d in e["covers"])
        assert covered == list(range(7))  # every day has a breakfast
        for e in plan["extras"]:  # peanut allergy holds for every meal type
            assert all(i["key"] not in ("peanut_butter", "trail_mix") for i in e["ingredients"])
        # "never again" removes a dinner from the next plan
        first = plan["meals"][0]["recipe"]["id"]
        assert c.post(f"/api/recipes/{first}/feedback", json={"vote": -1, "never": True}).json()["feedback"] == "never"
        replanned = c.post("/api/plans/generate", json={"keep_locked": False}).json()
        assert first not in [m["recipe"]["id"] for m in replanned["meals"]]
        assert c.post(f"/api/recipes/{first}/feedback", json={"vote": 0}).json()["feedback"] is None


def test_guest_rate_limit(monkeypatch):
    from app import maintenance
    monkeypatch.setattr(maintenance, "GUEST_MAX_PER_IP_PER_HOUR", 2)
    maintenance._hits.clear()
    seed(n_synthetic=0)
    with TestClient(app) as c:
        assert c.post("/api/auth/guest").status_code == 200
        assert c.post("/api/auth/guest").status_code == 200
        assert c.post("/api/auth/guest").status_code == 429
    maintenance._hits.clear()


def test_assistant_answers_and_acts():
    seed(n_synthetic=0)
    with TestClient(app) as c:
        c.post("/api/auth/guest")
        plan = c.get("/api/plans/current").json()
        wed = next(m for m in plan["meals"] if m["day"] == 2)["recipe"]["title"]
        r = c.post("/api/assistant/chat", json={"message": "What's for dinner Wednesday?"}).json()
        assert wed in r["reply"]
        r = c.post("/api/assistant/chat", json={"message": "swap wednesday please"}).json()
        assert r["plan_changed"] and wed in r["reply"]
        assert next(m for m in c.get("/api/plans/current").json()["meals"] if m["day"] == 2)["recipe"]["title"] != wed
        r = c.post("/api/assistant/chat", json={"message": "Am I under budget?"}).json()
        assert "budget" in r["reply"]
        r = c.post("/api/assistant/chat", json={"message": "is the peanut noodles dish safe for peanuts?"}).json()
        assert "Peanut Noodles" in r["reply"] and "label" in r["reply"]
        r = c.post("/api/assistant/chat", json={"message": "Quelles sont les meilleures aubaines?", "lang": "fr"}).json()
        assert "aubaines" in r["reply"].lower()
        r = c.post("/api/assistant/chat", json={"message": "tell me a story about whales"}).json()
        assert r["reply"]  # AI off in tests -> helpful fallback, never an error


def test_french_data_on_request():
    from app.i18n.recipes_fr import RECIPES_FR
    from app.i18n.translate import reset_cache
    seed(n_synthetic=10)
    reset_cache()
    with TestClient(app) as c:
        c.post("/api/auth/guest")
        en = c.get("/api/plans/current").json()
        fr = c.get("/api/plans/current", headers={"X-Lang": "fr"}).json()
        m_en, m_fr = en["meals"][0], fr["meals"][0]
        assert m_fr["recipe"]["title"] == RECIPES_FR[m_en["recipe"]["key"]][0] != m_en["recipe"]["title"]
        assert any(r["text"].startswith("Prêt en") for r in m_fr["reasons"])
        assert all("$" not in r["text"] or "\u00a0$" in r["text"] for r in m_fr["reasons"])
        # English is untouched, and the session cookie survives the French rewrite
        assert c.get("/api/plans/current").json()["meals"][0]["recipe"]["title"] == m_en["recipe"]["title"]


def test_demo_signin_stores_no_email_or_password():
    from sqlmodel import Session, select

    from app.db import engine
    from app.models import User
    seed(n_synthetic=10)
    with TestClient(app) as c:
        me = c.post("/api/auth/demo-signin", json={"name": "  Sam  "}).json()
        assert me["name"] == "Sam" and me["guest"] and not me["example"] and not me["onboarded"]
        # the request body has no email or password field, and the account can't be signed into again
        with Session(engine) as s:
            u = s.exec(select(User).where(User.id == me["id"])).one()
            assert u.email.endswith("@guest.invalid") and u.password_hash == "!"
        assert c.get("/api/auth/me").json()["id"] == me["id"]
        assert c.post("/api/auth/register", json={"name": "x", "email": "a@b.ca", "password": "12345678"}).status_code in (404, 405)


def test_assistant_answers_are_varied_and_specific():
    seed(n_synthetic=10)
    with TestClient(app) as c:
        c.post("/api/auth/guest")
        hist, replies = [], {}
        for q in ["how does the website work?", "why should I use this?", "why should I use this?", "how do I make the salmon?",
                  "is my data safe?", "what's my quickest dinner?", "what is the meaning of life", "thanks", "thanks"]:
            r = c.post("/api/assistant/chat", json={"message": q, "history": hist}).json()["reply"]
            replies.setdefault(q, []).append(r)
            hist += [{"role": "user", "content": q}, {"role": "assistant", "content": r}]
        assert replies["how does the website work?"][0].startswith("Three steps")
        assert len(set(replies["why should I use this?"])) == 2 and len(set(replies["thanks"])) == 2  # never the same twice in a row
        assert "Salmon" in replies["how do I make the salmon?"][0] and "minutes" in replies["how do I make the salmon?"][0]
        assert "nothing identifying" in replies["is my data safe?"][0] or "nothing personal" in replies["is my data safe?"][0]
        assert "I can help with your week" not in replies["what is the meaning of life"][0]
        fr = c.post("/api/assistant/chat", json={"message": "comment ça marche?", "lang": "fr"}).json()["reply"]
        assert fr.startswith("Trois étapes") and "$" in fr and " $" in fr


def test_assistant_before_setup_is_finished():
    seed(n_synthetic=10)
    with TestClient(app) as c:
        c.post("/api/auth/demo-signin", json={"name": "N"})
        r = c.post("/api/assistant/chat", json={"message": "how does the website work", "history": []})
        assert r.status_code == 200 and "10 questions" in r.json()["reply"]
        r = c.post("/api/assistant/chat", json={"message": "what's for dinner?", "history": []})
        assert r.status_code == 200 and "finish the 10 questions" in r.json()["reply"]


def test_any_real_store_can_be_planned_from():
    from app.directory import directory
    seed(n_synthetic=10)
    d = directory()
    if not d:  # the directory file ships with the frontend
        return
    entry = next(k for k, v in d.items() if v["banner"] == "iga" and v["province"] == "NB")
    with TestClient(app) as c:
        c.post("/api/auth/guest")
        st = c.post(f"/api/stores/directory/{entry}").json()
        assert st["banner"] == "IGA" and not st["pilot"] and st["city"] == d[entry]["city"]
        again = c.post(f"/api/stores/directory/{entry}").json()
        assert again["id"] == st["id"]  # picked twice, created once
        assert c.put("/api/household", json={"store_id": st["id"]}).status_code == 200
        plan = c.post("/api/plans/generate", json={"keep_locked": False}).json()
        assert plan["store"]["id"] == st["id"] and len(plan["meals"]) == 5 and plan["savings"] > 0
        assert all(s["pilot"] for s in c.get("/api/stores").json())  # the pilot list stays the pilot list
        assert c.post("/api/stores/directory/999999").status_code == 404


def test_taste_picks_steer_the_week():
    seed(n_synthetic=10)
    with TestClient(app) as c:
        c.post("/api/auth/guest")
        tastes = c.get("/api/meta").json()["tastes"]
        assert len(tastes) >= 20 and all(x["dinners"] >= 3 for x in tastes)
        c.put("/api/household", json={"cuisines": ["soups_stews"]})
        plan = c.post("/api/plans/generate", json={"keep_locked": False}).json()
        picked = [m for m in plan["meals"] if any(r["text"] == "One of your picks: Soups & stews" for r in m["reasons"])]
        assert len(picked) >= 2


def test_head_office_totals_are_weighted_to_pilot_scale():
    seed(n_synthetic=60)
    with TestClient(app) as c:
        c.post("/api/auth/login", json={"email": "admin@demo.ca", "password": "admin1234"})
        d = c.get("/api/admin/overview").json()
        k = d["kpis"]
        assert k["households"] > 1000  # 24 pilot stores at 140-260 households each, plus stores elsewhere
        assert 40 < k["avg_spend"] < 200 and 0 < k["avg_savings"] < k["avg_spend"]
        assert sum(r["households"] for r in d["regions"]) <= k["households"]
        assert all(s["households"] >= d["k_anon_min"] for s in d["stores"])
        assert any(r["region"] != "Atlantic Canada" and r["households"] > 0 for r in d["regions"])

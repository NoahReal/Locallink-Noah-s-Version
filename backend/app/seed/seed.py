"""Build the synthetic demo database.  Usage:  python -m app.seed.seed  (from /backend)

Reproducible: everything random uses a fixed seed. All data is fake and labelled "(Demo)".
"""
import random
from datetime import datetime, timedelta

from sqlmodel import Session, SQLModel, delete, select

from ..auth import hash_password
from ..timeutil import ATLANTIC, to_utc_naive, utcnow
from ..db import engine, init_db
from ..models import (City, Deal, Household, MealPlan, MissingReport, Product, ProductTag, Recipe,
                      RecipeIngredient, Store, StoreInventory, User)
from ..planner.catalog import load_catalog, profile_of, save_plan, week_start
from ..planner.engine import build_week
from .data import (ALLERGENS, COMPLIMENTS, MORE_RECIPES, PANTRY_STAPLES, CITIES, CUISINES, KIND_DIETS, PENDING_REVIEW, PRODUCTS, RECIPES,
                   STORES)

ORIGIN = {"L": "local_atlantic", "C": "canadian", "I": "import"}


def _price(x: float) -> float:
    """Round to grocery-style .49 / .99 endings."""
    whole = int(x)
    return whole + (0.49 if x - whole < 0.6 else 0.99) if x >= 1 else round(x, 2)


def generate_deals(session: Session, week_index: int = 0, keep_manual: bool = True) -> int:
    """(Re)generate this week's flyer, Scene+ and markdown deals. Returns number of deals created."""
    rng = random.Random(1000 + week_index)
    q = delete(Deal)
    if keep_manual:
        q = q.where(Deal.created_by == "seed")  # type: ignore[arg-type]
    session.exec(q)
    products = session.exec(select(Product)).all()
    stores = session.exec(select(Store)).all()
    mon_local = datetime.combine(week_start(), datetime.min.time(), tzinfo=ATLANTIC)
    mon = min(to_utc_naive(mon_local), utcnow() - timedelta(hours=1))  # weekend: next week's flyer is already live
    sun = to_utc_naive(mon_local + timedelta(days=6, hours=23, minutes=59))
    n = 0
    for banner in ("Sobeys", "Foodland"):
        flyer = rng.sample(products, 34)
        for p in flyer:
            pct = rng.choice([0.15, 0.2, 0.25, 0.3, 0.33, 0.4])
            session.add(Deal(product_id=p.id, banner=banner, type="flyer",
                             deal_price=_price(p.regular_price * (1 - pct)), starts_at=mon, ends_at=sun,
                             created_by="seed"))
            n += 1
        for p in rng.sample([x for x in products if x not in flyer], 10):
            session.add(Deal(product_id=p.id, banner=banner, type="scene_plus",
                             deal_price=_price(p.regular_price * rng.choice([0.9, 0.95, 1.0])),
                             scene_points=rng.choice([100, 150, 200, 300, 500]), starts_at=mon, ends_at=sun,
                             created_by="seed"))
            n += 1
    now = utcnow()
    tonight = to_utc_naive(datetime.now(ATLANTIC).replace(hour=23, minute=59, second=0, microsecond=0))
    perishables = [p for p in products if p.perishable]
    for s in stores:
        for p in rng.sample(perishables, rng.randint(3, 6)):
            pct = rng.choice([0.3, 0.4, 0.5])
            session.add(Deal(product_id=p.id, store_id=s.id, type="markdown",
                             deal_price=round(p.regular_price * (1 - pct), 2),
                             starts_at=now - timedelta(hours=2),
                             ends_at=tonight + timedelta(days=rng.choice([0, 0, 1])),
                             qty_available=rng.randint(3, 12), created_by="seed"))
            n += 1
    session.commit()
    return n


def seed(n_synthetic: int = 1400) -> None:
    rng = random.Random(42)
    SQLModel.metadata.drop_all(engine)
    init_db()
    with Session(engine) as s:
        cities = {}
        for name, prov, pop, lat, lng in CITIES:
            c = City(name=name, province=prov, population=pop, lat=lat, lng=lng)
            s.add(c)
            cities[name] = c
        s.flush()
        stores = []
        for banner, name, city, lat, lng in STORES:
            st = Store(banner=banner, name=name, city_id=cities[city].id, lat=lat, lng=lng,
                       hours="7am – 10pm" if banner == "Sobeys" else "8am – 9pm")
            s.add(st)
            stores.append(st)
        s.flush()

        prods = {}
        for (key, name, cat, group, pack, price, origin, aisle, _icon, perish, kind, allergens) in PRODUCTS:
            p = Product(key=key, name=name, category=cat, swap_group=group, pack_label=pack,
                        regular_price=price, origin=ORIGIN[origin], aisle=aisle, perishable=perish,
                        brand="Compliments" if key in COMPLIMENTS else "")
            s.add(p)
            prods[key] = (p, kind, allergens)
        s.flush()
        now = utcnow()
        for key, (p, kind, allergens) in prods.items():
            pending = key in PENDING_REVIEW
            for a in filter(None, allergens.split(",")):
                s.add(ProductTag(product_id=p.id, tag_type="allergen", tag=a, verified=not pending,
                                 verified_by=None if pending else "nutrition team (seed)",
                                 verified_at=None if pending else now))
            for d in KIND_DIETS[kind]:
                s.add(ProductTag(product_id=p.id, tag_type="diet", tag=d, verified=not pending,
                                 verified_by=None if pending else "nutrition team (seed)",
                                 verified_at=None if pending else now))
        # a supplier-submitted "may contain" claim awaiting review, so the queue has an allergen too
        s.add(ProductTag(product_id=prods["curry_paste"][0].id, tag_type="allergen", tag="shellfish", verified=False))

        for st in stores:
            for key, (p, _, _) in prods.items():
                exp = rng.randint(60, 420)
                ratio = rng.choice([0.6, 0.8, 1.0, 1.0, 1.1, 1.2, 1.5, 1.9])
                s.add(StoreInventory(store_id=st.id, product_id=p.id, expected_weekly_sales=exp,
                                     on_hand=int(exp * ratio), in_stock=rng.random() > 0.015,
                                     push_weight=0.0))

        all_recipes = [("dinner", *r) for r in RECIPES] + MORE_RECIPES
        for (meal, key, title, cuisine, protein, mins, diff, kid, healthy, _icon, ings, steps) in all_recipes:
            r = Recipe(key=key, title=title, cuisine=cuisine, protein=protein, cook_min=mins,
                       difficulty=diff, kid_friendly=kid, healthy=healthy, steps=steps, meal=meal)
            s.add(r)
            s.flush()
            for pk, packs in ings:
                s.add(RecipeIngredient(recipe_id=r.id, product_id=prods[pk][0].id, packs=packs))
        s.commit()

        generate_deals(s, 0)
        # the Spring Garden demo store is overstocked on carrots & broccoli: shows the store objective
        sg = stores[0]
        for key in ("carrots", "broccoli", "pork_chops"):
            inv = s.exec(select(StoreInventory).where(StoreInventory.store_id == sg.id,
                                                      StoreInventory.product_id == prods[key][0].id)).one()
            inv.on_hand, inv.expected_weekly_sales, inv.push_weight, inv.in_stock = 140, 50, 0.8, True
            s.add(inv)

        # ---- demo accounts
        def user(email, pw, name, role, store=None):
            u = User(email=email, password_hash=hash_password(pw), name=name, role=role,
                     store_id=store.id if store else None)
            s.add(u)
            s.flush()
            return u

        def store_named(n):
            return next(x for x in stores if x.name.startswith(n))

        priya = user("priya@demo.ca", "demo1234", "Priya", "customer")
        s.add(Household(user_id=priya.id, pantry="rice,flour,garlic,soy_sauce,maple_syrup", adults=2, kids=2, budget_weekly=260, budget_flex_pct=5,
                        plan_breakfast=True, plan_lunch=True, plan_snacks=True,
                        price_sensitivity="balanced", allergens="peanut", diets="", cuisines="italian,mexican,maritime",
                        dislikes="mushroom", max_cook_min=35, skill="comfortable", dinners_per_week=5,
                        city_id=cities["Halifax"].id, store_id=sg.id, prefer_local=True, reduce_waste=True,
                        kid_friendly=True, completed_onboarding=True))
        doug = user("doug@demo.ca", "demo1234", "Doug & Marie", "customer")
        s.add(Household(user_id=doug.id, adults=2, kids=0, budget_weekly=110, price_sensitivity="save_max", pantry="flour,honey,maple_syrup,mustard",
                        cuisines="maritime,canadian", max_cook_min=60, skill="confident", dinners_per_week=5,
                        city_id=cities["Amherst"].id, store_id=store_named("Sobeys Amherst").id,
                        prefer_local=True, large_text=True, print_friendly=True, completed_onboarding=True))
        sam = user("sam@demo.ca", "demo1234", "Sam", "customer")
        s.add(Household(user_id=sam.id, adults=1, kids=0, budget_weekly=70, pantry="rice,soy_sauce,garlic,flour", price_sensitivity="save_max",
                        diets="vegetarian", cuisines="asian,indian,mexican", max_cook_min=30, skill="beginner",
                        dinners_per_week=5, lunch_leftovers=True, city_id=cities["Moncton"].id,
                        store_id=store_named("Sobeys Moncton North").id, prefer_points=True, completed_onboarding=True))
        # a fresh account to demo the 10-question onboarding live
        user("new@demo.ca", "demo1234", "New shopper", "customer")
        user("jordan@demo.ca", "team1234", "Jordan (Spring Garden)", "teammate", sg)
        user("alex@demo.ca", "team1234", "Alex (Dieppe)", "teammate", store_named("Sobeys Dieppe"))
        user("admin@demo.ca", "admin1234", "Admin", "admin")
        s.commit()

        # ---- synthetic households + plan history (feeds head-office and store-team analytics only)
        # A survey-style sample: each synthetic household carries a weight = how many households it stands for
        # at its store. Pilot stores get a pilot-sized following (140-260 households each); stores elsewhere in
        # the Empire network, where people found Family Table on their own, get a few to a couple of dozen.
        # Averages come from real plans built by the planner; totals scale with the store network.
        catalogs = {}
        counter = {"i": 0}

        def sample_household(st, weight):
            i = counter["i"]
            counter["i"] += 1
            u = User(email=f"synthetic{i}@demo.invalid", password_hash="!", name=f"Household {i}",
                     role="customer", synthetic=True)
            s.add(u)
            s.flush()
            adults, kids = rng.choice([(1, 0), (2, 0), (2, 1), (2, 2), (2, 3), (1, 1), (3, 0)])
            h = Household(
                user_id=u.id, adults=adults, kids=kids, weight=weight,
                budget_weekly=rng.choice([60, 80, 100, 120, 150, 180, 220]) * (1 + 0.3 * kids),
                budget_flex_pct=rng.choice([0, 5, 10]),
                price_sensitivity=rng.choice(["save_max", "balanced", "balanced", "quality"]),
                allergens=",".join(rng.sample(ALLERGENS, rng.choice([0, 0, 0, 1, 1, 2]))),
                diets=rng.choice(["", "", "", "", "vegetarian", "halal", "pescatarian", "no_pork"]),
                cuisines=",".join(rng.sample(CUISINES, rng.randint(0, 3))),
                max_cook_min=rng.choice([20, 30, 45, 60, 90]), skill=rng.choice(["beginner", "comfortable", "confident"]),
                dinners_per_week=rng.choice([3, 4, 5, 5, 6, 7]), lunch_leftovers=rng.random() < .3,
                plan_breakfast=rng.random() < .4, plan_lunch=rng.random() < .3, plan_snacks=rng.random() < .3,
                city_id=st.city_id, store_id=st.id, prefer_local=rng.random() < .4,
                prefer_points=rng.random() < .3, kid_friendly=kids > 0, healthy=rng.random() < .4,
                pantry=",".join(rng.sample(PANTRY_STAPLES, rng.randint(0, 5))),
                completed_onboarding=True,
            )
            s.add(h)
            s.flush()
            # stores outside the pilot carry no store-level data, so one catalog per banner serves them all
            key = st.id if st.name.endswith("(Demo)") else f"banner:{st.banner}"
            if key not in catalogs:
                catalogs[key] = load_catalog(s, st)
            result = build_week(catalogs[key], profile_of(h))  # same profile + catalog = same week, so build once
            if not result.meals:
                return
            for _ in range(rng.choice([1, 2, 2, 3, 3, 4])):  # most households plan most weeks
                days_ago = 41 - min(41, int(42 * rng.random() ** 0.5))  # adoption grows steadily: recent days busier, no spike
                created = utcnow() - timedelta(days=days_ago, hours=rng.randint(0, 12))
                save_plan(s, h, st, result, created_at=created, wk=week_start(created.date()))

        per_store = max(1, round(n_synthetic * 0.5 / len(stores)))
        for st in stores:
            target = rng.randint(140, 260)
            for _ in range(per_store):
                sample_household(st, round(target / per_store, 3))
        s.commit()

        from ..directory import BANNER_NAME, directory, store_for
        entries = sorted(directory().items())
        rng.shuffle(entries)
        n_network = max(0, n_synthetic - per_store * len(stores))
        for entry_id, d in entries[:n_network]:
            st = store_for(s, entry_id)
            small = BANNER_NAME.get(d["banner"]) in ("Lawtons Drugs", "Needs Convenience")
            sample_household(st, float(rng.randint(1, 6) if small else rng.randint(4, 24)))
        s.commit()

        # ---- anonymous out-of-stock reports for the teammate Restock Pulse queue
        for st in stores:
            for _ in range(rng.randint(2, 9)):
                p = rng.choice(list(prods.values()))[0]
                for _ in range(rng.randint(1, 5)):
                    s.add(MissingReport(store_id=st.id, product_id=p.id,
                                        reported_at=utcnow() - timedelta(minutes=rng.randint(5, 600))))
        s.commit()
        n_plans = len(s.exec(select(MealPlan)).all())
        print(f"Seeded {len(stores)} stores in {len(cities)} cities, {len(prods)} products, "
              f"{len(RECIPES) + len(MORE_RECIPES)} recipes, {counter['i']} sample households, {n_plans} plans.")


if __name__ == "__main__":
    seed()

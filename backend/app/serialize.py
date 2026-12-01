"""Shape DB rows into the JSON the frontend uses."""
from __future__ import annotations

import json

from sqlmodel import Session, select

from .models import (City, Household, MealPlan, MealPlanItem, Product, ProductTag, Recipe, RecipeFeedback,
                     ShoppingListItem, Store)
from .planner.engine import DAY_NAMES, SHARES, SLOT_ORDER, slot_share
from .timeutil import iso

PERSONALITIES = [
    # (test, name, blurb): first match wins. Mirrors LocalLink's "trip personality".
    (lambda h: h.price_sensitivity == "save_max" and h.reduce_waste, "The Thrifty Planner",
     "Every deal counts and nothing goes to waste."),
    (lambda h: h.prefer_local, "The Maritime Loyalist", "Local first, with an eye on the flyer."),
    (lambda h: h.kids >= 2, "The Family Feeder", "Kid-approved dinners that stretch the budget."),
    (lambda h: h.healthy, "The Fresh Fan", "Colourful, balanced plates without the fuss."),
    (lambda h: h.price_sensitivity == "quality", "The Weeknight Foodie", "Good ingredients, smart shortcuts."),
    (lambda h: h.max_cook_min <= 25, "The Speed Cook", "In and out of the kitchen in 25."),
]


def personality(h: Household) -> dict:
    for test, name, blurb in PERSONALITIES:
        if test(h):
            return {"name": name, "blurb": blurb}
    return {"name": "The Balanced Household", "blurb": "A bit of savings, a bit of everything."}


def priorities(h: Household) -> list[str]:
    out = []
    for flag, label in [("prefer_local", "buy local"), ("prefer_points", "Scene+ points"),
                        ("reduce_waste", "less food waste"), ("kid_friendly", "kid-friendly"),
                        ("healthy", "healthier meals")]:
        if getattr(h, flag):
            out.append(label)
    return out


def household_json(h: Household, session: Session) -> dict:
    store = session.get(Store, h.store_id) if h.store_id else None
    city = session.get(City, h.city_id) if h.city_id else None
    d = h.model_dump()
    d.update({
        "allergens": sorted(h.allergen_set()), "diets": sorted(h.diet_set()),
        "cuisines": sorted(h.cuisine_set()), "pantry": sorted(h.pantry_set()),
        "personality": personality(h), "priorities": priorities(h),
        "store": store_json(store, session) if store else None,
        "city": city.model_dump() if city else None,
    })
    return d


def store_json(s: Store, session: Session) -> dict:
    city = session.get(City, s.city_id)
    return {**s.model_dump(), "name": s.name.replace(" (Demo)", ""), "city": city.name, "province": city.province,
            "pilot": s.name.endswith("(Demo)")}


def product_json(p: Product, tags: list[ProductTag] | None = None) -> dict:
    d = p.model_dump()
    if tags is not None:
        d["allergens"] = sorted({t.tag for t in tags if t.tag_type == "allergen"})
        d["diets"] = sorted({t.tag for t in tags if t.tag_type == "diet" and t.verified})
        d["reviewed"] = all(t.verified for t in tags)
    return d


def tags_by_product(session: Session) -> dict[int, list[ProductTag]]:
    out: dict[int, list[ProductTag]] = {}
    for t in session.exec(select(ProductTag)).all():
        out.setdefault(t.product_id, []).append(t)
    return out


def recipe_json(r: Recipe) -> dict:
    d = r.model_dump()
    d["steps"] = [s for s in r.steps.split("\n") if s.strip()]
    return d


def plan_json(session: Session, plan: MealPlan, h: Household) -> dict:
    store = session.get(Store, plan.store_id)
    items = session.exec(select(MealPlanItem).where(MealPlanItem.plan_id == plan.id).order_by(MealPlanItem.day)).all()
    list_items = session.exec(select(ShoppingListItem).where(ShoppingListItem.plan_id == plan.id)).all()
    by_pid = {li.product_id: li for li in list_items}
    products = {p.id: p for p in session.exec(select(Product)).all()}
    feedback = {f.recipe_id: f for f in session.exec(select(RecipeFeedback).where(RecipeFeedback.household_id == h.id)).all()}
    meals, extras = [], []
    for it in items:
        r = session.get(Recipe, it.recipe_id)
        reasons = json.loads(it.reasons)
        ingredients = []
        for ln in json.loads(it.lines):
            used = products[ln["pid"]]
            li = by_pid.get(used.id)
            orig = products.get(ln.get("from_pid")) if ln.get("from_pid") else None
            ingredients.append({
                "product_id": used.id, "key": used.key, "name": used.name, "category": used.category, "group": used.swap_group, "brand": used.brand,
                "aisle": used.aisle, "origin": used.origin, "pack_label": used.pack_label,
                "packs_used": ln["packs"], "in_pantry": bool(ln.get("pantry")),
                "swapped_from": orig.name if orig else None, "swap_reason": ln.get("why"),
                "deal_type": li.deal_type if li else None,
                "price": li.unit_price if li else None, "regular_price": li.regular_price if li else None,
            })
        fb = feedback.get(r.id)
        entry = {
            "id": it.id, "slot": it.slot, "day": it.day, "day_name": DAY_NAMES[it.day], "locked": it.locked,
            "cost": it.cost, "reasons": reasons, "recipe": recipe_json(r), "ingredients": ingredients,
            "covers": [int(d) for d in it.covers.split(",") if d != ""],
            "feedback": ("never" if fb.never else "up" if fb.vote > 0 else "down" if fb.vote < 0 else None) if fb else None,
        }
        (meals if it.slot == "dinner" else extras).append(entry)
    hh = household_json(h, session)
    return {
        "id": plan.id, "week_start": plan.week_start.isoformat(), "created_at": iso(plan.created_at),
        "total_cost": plan.total_cost, "regular_cost": plan.regular_cost,
        "savings": round(plan.regular_cost - plan.total_cost, 2), "budget": plan.budget,
        "over_budget": plan.over_budget, "est_points": plan.est_points,
        "ai_summary": plan.ai_summary, "summary_source": plan.summary_source,
        "store": store_json(store, session), "meals": meals,
        "extras": sorted(extras, key=lambda e: (SLOT_ORDER.index(e["slot"]), e["day"])),
        "budgets": slot_budgets(h, plan.budget),
        "spend": {slot: round(sum(e["cost"] for e in (meals if slot == "dinner" else [x for x in extras if x["slot"] == slot])), 2)
                  for slot in slot_budgets(h, plan.budget)},
        "list_count": len(list_items),
        "local_count": sum(1 for li in list_items if products[li.product_id].origin == "local_atlantic"),
        "household": {"adults": h.adults, "kids": h.kids, "allergens": hh["allergens"], "diets": hh["diets"],
                      "priorities": hh["priorities"], "personality": hh["personality"]},
    }


def slot_budgets(h: Household, total: float) -> dict[str, float]:
    """How the weekly budget is shared between meal types (mirrors planner.engine.build_week)."""
    counts = {"breakfast": h.breakfasts_per_week, "lunch": h.lunches_per_week, "snack": h.snacks_per_week}
    slots = [s for s, on in (("breakfast", h.plan_breakfast), ("lunch", h.plan_lunch and not h.lunch_leftovers),
                             ("snack", h.plan_snacks)) if on and counts[s] > 0]
    weights = {k: slot_share(k, counts.get(k, 0)) for k in ["dinner", *slots]}
    share = sum(weights.values())
    return {k: round(total * w / share, 2) for k, w in weights.items()}

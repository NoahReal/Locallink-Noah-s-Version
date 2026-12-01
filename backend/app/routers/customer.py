"""Customer-facing API: profile (10-question setup), plans, shopping list, deals, tonight, stores."""
from __future__ import annotations

import json
import math
import re
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from sqlmodel import Session, select

from ..ai_summary import ai_summary
from ..auth import current_user, require_role
from ..config import APP_NAME, AI_ENABLED
from ..db import get_session
from ..models import (City, Deal, Household, MealPlan, MealPlanItem, MissingReport, Product, Recipe, RecipeFeedback,
                      RecipeIngredient, ShoppingListItem, Store, User)
from ..planner.catalog import active_deals, generate_for_household, load_catalog, profile_of
from ..planner.engine import portion_cost, product_ok, resolve, substitutes
from ..seed.data import ALLERGENS, CUISINES, DIETS, HOME_ITEMS, PANTRY_STAPLES
from ..serialize import household_json, personality, plan_json, product_json, recipe_json, store_json, tags_by_product
from ..timeutil import iso

router = APIRouter(prefix="/api", tags=["customer"])
customer = require_role("customer")

AISLES = {
    "P1": "Produce · roots, onions & fruit", "P2": "Produce · fresh greens & veg",
    "M1": "Meat · poultry", "M2": "Meat · beef & turkey", "M3": "Meat · pork & bacon", "M4": "Seafood counter",
    "D1": "Dairy · milk, butter & eggs", "D2": "Dairy · cheese", "D3": "Dairy · tofu & plant-based",
    "B1": "Bakery · bread", "B2": "Bakery · wraps, buns & dough",
    "A1": "Aisle 1 · baking, spices & condiments", "A2": "Aisle 2 · international & sauces",
    "A3": "Aisle 3 · pasta, rice & grains", "A4": "Aisle 4 · canned, beans & broth",
    "A5": "Aisle 5 · spreads & sweeteners", "M5": "Deli counter", "F1": "Frozen · vegetables & fries", "F2": "Frozen · meals & fruit",
}
AISLE_ORDER = list(AISLES)


def _household(session: Session, user: User) -> Household:
    h = session.exec(select(Household).where(Household.user_id == user.id)).first()
    if not h:
        h = Household(user_id=user.id)
        session.add(h)
        session.commit()
        session.refresh(h)
    return h


def _current_plan(session: Session, h: Household) -> MealPlan | None:
    return session.exec(select(MealPlan).where(MealPlan.household_id == h.id, MealPlan.current == True)  # noqa: E712
                        .order_by(MealPlan.id.desc())).first()


# ------------------------------------------------------------------ meta / search
def _slug(name: str) -> str:
    return "home_" + re.sub(r"[^a-z0-9]+", "_", name.lower()).strip("_")


def pantry_catalog(session: Session) -> list[dict]:
    """Everything a household can mark as 'already at home': every store product plus common household items."""
    out, seen = [], set()
    for p in session.exec(select(Product).order_by(Product.category, Product.name)).all():
        out.append({"key": p.key, "name": p.name, "group": p.category, "product": True})
        seen.add(p.name.lower())
    for group, names in HOME_ITEMS.items():
        for n in names:
            if n.lower() not in seen:
                out.append({"key": _slug(n), "name": n, "group": group, "product": False})
    return out


@router.get("/meta")
def meta(session: Session = Depends(get_session)):
    return {
        "app_name": APP_NAME, "allergens": ALLERGENS, "diets": DIETS, "cuisines": CUISINES, "tastes": _tastes(session),
        "pantry_staples": PANTRY_STAPLES, "pantry_catalog": pantry_catalog(session),
        "ai_enabled": AI_ENABLED, "aisles": AISLES,
    }


def _tastes(s: Session) -> list[dict]:
    """Setup question 6: base cuisines plus taste tags, each with how many dinners it matches."""
    from ..tastes import EXTRA, tags_for
    counts: dict[str, int] = {}
    for r in s.exec(select(Recipe).where(Recipe.meal == "dinner")).all():
        for tag in tags_for(r.key, r.title, r.cuisine, r.protein, r.meal):
            counts[tag] = counts.get(tag, 0) + 1
    out = [{"key": c, "group": "cuisine", "dinners": counts.get(c, 0)} for c in CUISINES]
    out += [{"key": k, "group": g, "dinners": counts.get(k, 0)} for k, (_, g) in EXTRA.items()]
    return out


@router.get("/cities")
def cities(session: Session = Depends(get_session)):
    out = []
    stores = session.exec(select(Store)).all()
    for c in session.exec(select(City).order_by(City.population.desc())).all():
        cs = [store_json(s, session) for s in stores if s.city_id == c.id]
        out.append({**c.model_dump(), "stores": cs})
    return out


@router.post("/stores/directory/{entry_id}")
def store_from_directory(entry_id: int, user: User = Depends(current_user), session: Session = Depends(get_session)):
    """Any real Empire store from the store finder, ready to plan from (added the first time it's picked)."""
    from ..directory import store_for
    st = store_for(session, entry_id)
    if not st:
        raise HTTPException(404, "That store isn't in the directory")
    return store_json(st, session)


@router.get("/stores")
def stores(session: Session = Depends(get_session)):
    """The pilot stores (store-level stock and markdowns). Stores added from the directory aren't listed here."""
    out = []
    for s in session.exec(select(Store)).all():
        if not s.name.endswith("(Demo)"):
            continue
        d = store_json(s, session)
        deals = active_deals(session, s)
        d["deal_count"] = len(deals)
        d["markdown_count"] = sum(1 for x in deals if x.type == "markdown")
        out.append(d)
    return out


@router.get("/search")
def search(q: str = "", session: Session = Depends(get_session)):
    q = q.strip().lower()
    if len(q) < 2:
        return []
    res: list[dict] = []
    for c in session.exec(select(City)).all():
        if q in c.name.lower():
            res.append({"type": "city", "id": c.id, "title": c.name, "subtitle": f"{c.province} · Maritimes",
                        "lat": c.lat, "lng": c.lng})
    for s in session.exec(select(Store)).all():
        if q in s.name.lower():
            city = session.get(City, s.city_id)
            res.append({"type": "store", "id": s.id, "title": s.name, "subtitle": f"{city.name}, {city.province}",
                        "lat": s.lat, "lng": s.lng})
    for r in session.exec(select(Recipe)).all():
        if q in r.title.lower() or q in r.cuisine:
            res.append({"type": "recipe", "id": r.id, "key": r.key, "title": r.title,
                        "subtitle": f"{r.cook_min} min · {r.cuisine.replace('_', ' ').title()}"})
    for p in session.exec(select(Product)).all():
        if q in p.name.lower():
            res.append({"type": "product", "id": p.id, "key": p.key, "title": p.name,
                        "subtitle": f"{p.category} · {p.pack_label}"})
    return res[:12]


# ------------------------------------------------------------------ household (10-question setup)
LIST_FIELDS = {"allergens", "diets", "cuisines", "pantry"}
EDITABLE = {
    "adults", "kids", "budget_weekly", "budget_flex_pct", "price_sensitivity", "dislikes", "max_cook_min",
    "skill", "dinners_per_week", "lunch_leftovers", "city_id", "store_id", "prefer_local", "prefer_points",
    "reduce_waste", "kid_friendly", "healthy", "large_text", "print_friendly", "completed_onboarding",
    "plan_breakfast", "plan_lunch", "plan_snacks", "breakfasts_per_week", "lunches_per_week", "snacks_per_week",
} | LIST_FIELDS


@router.get("/household")
def get_household(user: User = Depends(customer), session: Session = Depends(get_session)):
    return household_json(_household(session, user), session)


@router.put("/household")
def put_household(body: dict[str, Any], user: User = Depends(customer), session: Session = Depends(get_session)):
    h = _household(session, user)
    for k, v in body.items():
        if k not in EDITABLE:
            continue
        if k in LIST_FIELDS:
            v = ",".join(sorted({str(x) for x in (v or [])}))
        if k == "store_id" and v is not None:
            st = session.get(Store, int(v))
            if not st:
                raise HTTPException(400, "Unknown store")
            h.city_id = st.city_id
        setattr(h, k, v)
    if "pantry" in body:
        known = {x["key"] for x in pantry_catalog(session)}
        keep = sorted(k for k in h.pantry_set() if k in known)[:400]
        h.pantry = ",".join(keep)
    if h.allergens:
        bad = h.allergen_set() - set(ALLERGENS)
        if bad:
            raise HTTPException(400, f"Unknown allergen: {', '.join(bad)}")
    session.add(h)
    session.commit()
    session.refresh(h)
    return household_json(h, session)


@router.post("/household/preview-personality")
def preview_personality(body: dict[str, Any]):
    h = Household(user_id=0)
    for k, v in body.items():
        if k in EDITABLE and k not in LIST_FIELDS:
            setattr(h, k, v)
    return personality(h)


# ------------------------------------------------------------------ plans
class GenerateIn(BaseModel):
    keep_locked: bool = True
    anchors: list[int] = []
    exclude: list[int] = []


@router.post("/plans/generate")
def generate(body: GenerateIn, user: User = Depends(customer), session: Session = Depends(get_session)):
    h = _household(session, user)
    if not h.store_id:
        raise HTTPException(400, "Pick your store first")
    locked = {}
    cur = _current_plan(session, h)
    if cur and body.keep_locked:
        for it in session.exec(select(MealPlanItem).where(MealPlanItem.plan_id == cur.id, MealPlanItem.locked == True,  # noqa: E712
                                                       MealPlanItem.slot == "dinner")).all():
            if it.day < h.dinners_per_week:
                locked[it.day] = it.recipe_id
    plan = generate_for_household(session, h, locked=locked, anchors=set(body.anchors), exclude=set(body.exclude))
    out = plan_json(session, plan, h)
    out["excluded"] = getattr(plan, "_excluded", {})
    return out


@router.get("/plans/current")
def current(user: User = Depends(customer), session: Session = Depends(get_session)):
    h = _household(session, user)
    plan = _current_plan(session, h)
    if not plan:
        return None
    return plan_json(session, plan, h)


def _own_plan(session: Session, user: User, plan_id: int) -> tuple[MealPlan, Household]:
    h = _household(session, user)
    plan = session.get(MealPlan, plan_id)
    if not plan or plan.household_id != h.id:
        raise HTTPException(404, "Plan not found")
    return plan, h


class LockIn(BaseModel):
    locked: bool


@router.patch("/plans/{plan_id}/meals/{day}")
def lock_meal(plan_id: int, day: int, body: LockIn, user: User = Depends(customer), session: Session = Depends(get_session)):
    plan, h = _own_plan(session, user, plan_id)
    it = session.exec(select(MealPlanItem).where(MealPlanItem.plan_id == plan.id, MealPlanItem.day == day,
                                                 MealPlanItem.slot == "dinner")).first()
    if not it:
        raise HTTPException(404, "No meal that day")
    it.locked = body.locked
    session.add(it)
    session.commit()
    return plan_json(session, plan, h)


@router.post("/plans/{plan_id}/meals/{day}/swap")
def swap_meal(plan_id: int, day: int, user: User = Depends(customer), session: Session = Depends(get_session)):
    """Replace one dinner; every other day is kept as-is."""
    plan, h = _own_plan(session, user, plan_id)
    items = session.exec(select(MealPlanItem).where(MealPlanItem.plan_id == plan.id, MealPlanItem.slot == "dinner")).all()
    target = next((i for i in items if i.day == day), None)
    if not target:
        raise HTTPException(404, "No meal that day")
    locked = {i.day: i.recipe_id for i in items if i.day != day}
    new = generate_for_household(session, h, locked=locked, exclude={target.recipe_id})
    # carry over the user's real lock flags
    for it in session.exec(select(MealPlanItem).where(MealPlanItem.plan_id == new.id)).all():
        old = next((i for i in items if i.day == it.day), None)
        it.locked = bool(old and old.locked and it.day != day)
        session.add(it)
    session.commit()
    return plan_json(session, new, h)


_FR_SUMMARY: dict[tuple[int, str], str] = {}  # (plan id, English AI text) -> French AI text


@router.post("/plans/{plan_id}/summary")
def summary(plan_id: int, request: Request, refresh: bool = False, user: User = Depends(customer),
            session: Session = Depends(get_session)):
    plan, h = _own_plan(session, user, plan_id)
    if not plan.ai_summary or refresh:
        text, source = ai_summary(plan_json(session, plan, h))
        plan.ai_summary, plan.summary_source = text, source
        session.add(plan)
        session.commit()
    text, source = plan.ai_summary, plan.summary_source
    # The template note is translated by the French middleware; an AI note is rewritten in French by the model.
    if source == "ai" and request.headers.get("x-lang") == "fr":
        key = (plan.id, text)
        if key not in _FR_SUMMARY:
            fr, fr_source = ai_summary(plan_json(session, plan, h), lang="fr")
            if fr_source != "ai":
                return {"text": fr, "source": "template"}  # translated at the edge
            if len(_FR_SUMMARY) > 500:
                _FR_SUMMARY.clear()
            _FR_SUMMARY[key] = fr
        return {"text": _FR_SUMMARY[key], "source": "ai"}
    return {"text": text, "source": source}


# ------------------------------------------------------------------ shopping list
def _list_payload(session: Session, plan: MealPlan, h: Household) -> dict:
    items = session.exec(select(ShoppingListItem).where(ShoppingListItem.plan_id == plan.id)).all()
    used: dict[int, float] = {}
    for it in session.exec(select(MealPlanItem).where(MealPlanItem.plan_id == plan.id)).all():
        for ln in json.loads(it.lines):
            used[ln["pid"]] = used.get(ln["pid"], 0) + ln["packs"]
    groups: dict[str, list] = {}
    for li in items:
        p = session.get(Product, li.product_id)
        orig = session.get(Product, li.swapped_from) if li.swapped_from else None
        u = used.get(li.product_id if not li.swapped_from else li.swapped_from, 0)
        groups.setdefault(p.aisle, []).append({
            "id": li.id, "product": product_json(p), "packs": li.packs, "unit_price": li.unit_price,
            "regular_price": li.regular_price, "line_total": round(li.unit_price * li.packs, 2),
            "deal_type": li.deal_type, "checked": li.checked,
            "swapped_from": orig.name if orig else None,
            "leftover_pct": max(0, round((li.packs - u) / li.packs * 100)) if li.packs else 0,
        })
    out = [{"aisle": a, "label": AISLES.get(a, a), "items": sorted(groups[a], key=lambda x: x["product"]["name"])}
           for a in sorted(groups, key=lambda a: AISLE_ORDER.index(a) if a in AISLE_ORDER else 99)]
    total = round(sum(i["line_total"] for g in out for i in g["items"]), 2)
    regular = round(sum(i["regular_price"] * i["packs"] for g in out for i in g["items"]), 2)
    return {"plan_id": plan.id, "store": store_json(session.get(Store, plan.store_id), session),
            "groups": out, "total": total, "regular_total": regular, "savings": round(regular - total, 2),
            "budget": plan.budget, "pantry": sorted(h.pantry_set())}


@router.get("/plans/{plan_id}/list")
def shopping_list(plan_id: int, user: User = Depends(customer), session: Session = Depends(get_session)):
    plan, h = _own_plan(session, user, plan_id)
    return _list_payload(session, plan, h)


def _own_item(session: Session, user: User, item_id: int) -> tuple[ShoppingListItem, MealPlan, Household]:
    li = session.get(ShoppingListItem, item_id)
    if not li:
        raise HTTPException(404, "Item not found")
    plan, h = _own_plan(session, user, li.plan_id)
    return li, plan, h


class CheckIn(BaseModel):
    checked: bool


@router.patch("/list/{item_id}")
def check_item(item_id: int, body: CheckIn, user: User = Depends(customer), session: Session = Depends(get_session)):
    li, _, _ = _own_item(session, user, item_id)
    li.checked = body.checked
    session.add(li)
    session.commit()
    return {"ok": True}


def _subs_payload(session: Session, li: ShoppingListItem, h: Household, store: Store) -> list[dict]:
    cat = load_catalog(session, store)
    prof = profile_of(h)
    p = cat.products[li.product_id]
    out = []
    for q in substitutes(p, cat, prof)[:4]:
        out.append({
            "product_id": q.id, "name": q.name, "aisle": q.aisle, "aisle_label": AISLES.get(q.aisle, q.aisle),
            "origin": q.origin, "unit_price": q.unit_price, "regular_price": q.price, "deal_type": q.deal_type,
            "delta": round(q.unit_price - li.unit_price, 2), "price_parity": q.unit_price <= li.unit_price + 0.01,
            "key": q.key, "category": session.get(Product, q.id).category,
        })
    return out


@router.get("/list/{item_id}/substitutes")
def item_substitutes(item_id: int, user: User = Depends(customer), session: Session = Depends(get_session)):
    li, plan, h = _own_item(session, user, item_id)
    return _subs_payload(session, li, h, session.get(Store, plan.store_id))


@router.post("/list/{item_id}/missing")
def report_missing(item_id: int, user: User = Depends(customer), session: Session = Depends(get_session)):
    """Shelf is empty: send an anonymous signal to the store team and return safe swaps."""
    li, plan, h = _own_item(session, user, item_id)
    session.add(MissingReport(store_id=plan.store_id, product_id=li.product_id))
    session.commit()
    return {"reported": True, "substitutes": _subs_payload(session, li, h, session.get(Store, plan.store_id))}


class SwapIn(BaseModel):
    product_id: int


@router.post("/list/{item_id}/swap")
def swap_item(item_id: int, body: SwapIn, user: User = Depends(customer), session: Session = Depends(get_session)):
    li, plan, h = _own_item(session, user, item_id)
    store = session.get(Store, plan.store_id)
    cat = load_catalog(session, store)
    orig, new = cat.products[li.product_id], cat.products.get(body.product_id)
    if not new or new.swap_group != orig.swap_group or not product_ok(new, profile_of(h))[0]:
        raise HTTPException(400, "That swap isn't safe for your household")
    li.swapped_from = li.swapped_from or li.product_id
    li.product_id, li.unit_price, li.regular_price = new.id, new.unit_price, new.price
    li.deal_id, li.deal_type, li.checked = new.deal_id, new.deal_type, False
    session.add(li)
    session.commit()
    return _list_payload(session, plan, h)


# ------------------------------------------------------------------ deals & tonight
def _deal_rows(session: Session, store: Store, planned: set[int]) -> list[dict]:
    tags = tags_by_product(session)
    rows = []
    for d in active_deals(session, store):
        p = session.get(Product, d.product_id)
        price = round(p.regular_price * (1.03 if store.banner == "Foodland" else 1.0), 2)
        rows.append({
            "id": d.id, "type": d.type, "deal_price": d.deal_price, "regular_price": price,
            "pct_off": max(0, round((1 - d.deal_price / price) * 100)), "scene_points": d.scene_points,
            "ends_at": iso(d.ends_at), "qty_available": d.qty_available,
            "product": product_json(p, tags.get(p.id, [])), "in_plan": p.id in planned,
        })
    order = {"markdown": 0, "flyer": 1, "scene_plus": 2}
    return sorted(rows, key=lambda r: (order.get(r["type"], 3), -r["pct_off"]))


@router.get("/deals")
def deals(store_id: int | None = None, user: User = Depends(current_user), session: Session = Depends(get_session)):
    h = session.exec(select(Household).where(Household.user_id == user.id)).first()
    sid = store_id or (h.store_id if h else None) or user.store_id or 1
    store = session.get(Store, sid)
    if not store:
        raise HTTPException(404, "Store not found")
    planned: set[int] = set()
    if h:
        plan = _current_plan(session, h)
        if plan:
            planned = {li.product_id for li in session.exec(select(ShoppingListItem).where(ShoppingListItem.plan_id == plan.id)).all()}
    return {"store": store_json(store, session), "deals": _deal_rows(session, store, planned)}


@router.get("/tonight")
def tonight(user: User = Depends(customer), session: Session = Depends(get_session)):
    """Markdown-to-Menu: quick dinners built around today's 'Enjoy Tonight' markdowns at your store."""
    h = _household(session, user)
    if not h.store_id:
        raise HTTPException(400, "Pick your store first")
    store = session.get(Store, h.store_id)
    cat = load_catalog(session, store)
    prof = profile_of(h)
    prof.max_cook_min = max(prof.max_cook_min, 45)
    markdown_ids = {p.id for p in cat.products.values() if p.deal_type == "markdown"}
    ideas = []
    for r in cat.recipes.values():
        if r.meal != "dinner":
            continue
        rr, _ = resolve(r, cat, prof)
        if not rr:
            continue
        hits = [p for p, _ in rr.lines if p.id in markdown_ids]
        if not hits:
            continue
        saved = round(portion_cost(rr, regular=True) - portion_cost(rr), 2)
        ideas.append({"recipe": recipe_json(session.get(Recipe, r.id)), "cost": portion_cost(rr), "saved": saved,
                      "markdowns": [{"name": p.name, "price": p.unit_price, "regular": p.price, "key": p.key} for p in hits],
                      "swaps": [f"{a.name} for {b.name}" for a, b, _ in rr.swaps]})
    ideas.sort(key=lambda x: (-len(x["markdowns"]), -x["saved"], x["recipe"]["cook_min"]))
    md_deals = [d for d in _deal_rows(session, store, set()) if d["type"] == "markdown"]
    return {"store": store_json(store, session), "markdowns": md_deals, "ideas": ideas[:6]}


@router.get("/recipes")
def recipe_list(user: User = Depends(customer), session: Session = Depends(get_session)):
    """Recipe browser: every recipe, priced at the shopper's store and checked against their household."""
    h = _household(session, user)
    store = session.get(Store, h.store_id) if h.store_id else session.exec(select(Store)).first()
    cat = load_catalog(session, store)
    prof = profile_of(h, session)
    names = {p.id: p.name for p in cat.products.values()}
    rows = []
    for r in session.exec(select(Recipe).order_by(Recipe.title)).all():
        rr, why = resolve(cat.recipes[r.id], cat, prof)
        ings = [names[pid] for pid, _ in cat.recipes[r.id].ingredients]
        deals = sum(1 for p, _ in rr.lines if p.deal_price is not None) if rr else 0
        rows.append({
            **recipe_json(r), "ingredients": ings, "fits": rr is not None, "why_not": why or None,
            "cost": portion_cost(rr) if rr else None, "deals": deals,
            "swaps": [f"{a.name} for {b.name}" for a, b, _ in rr.swaps] if rr else [],
            "liked": r.id in prof.liked, "disliked": r.id in prof.disliked, "never": r.id in prof.never,
        })
    return {"store": store_json(store, session), "recipes": rows}


@router.get("/recipes/{recipe_id}")
def recipe_detail(recipe_id: int, user: User = Depends(current_user), session: Session = Depends(get_session)):
    r = session.get(Recipe, recipe_id)
    if not r:
        raise HTTPException(404, "Recipe not found")
    tags = tags_by_product(session)
    ings = []
    for ri in session.exec(select(RecipeIngredient).where(RecipeIngredient.recipe_id == r.id)).all():
        p = session.get(Product, ri.product_id)
        ings.append({**product_json(p, tags.get(p.id, [])), "packs": ri.packs})
    out = {"recipe": recipe_json(r), "ingredients": ings, "verdict": None}
    h = session.exec(select(Household).where(Household.user_id == user.id)).first()
    if h and h.store_id:
        cat = load_catalog(session, session.get(Store, h.store_id))
        rr, why = resolve(cat.recipes[r.id], cat, profile_of(h))
        out["verdict"] = ({"ok": True, "cost": portion_cost(rr), "swaps": [f"{a.name} swapped for {b.name} ({w})" for a, b, w in rr.swaps]}
                          if rr else {"ok": False, "why": why})
    return out


class FeedbackIn(BaseModel):
    vote: int = 0  # 1 = thumbs up, -1 = thumbs down, 0 = clear
    never: bool = False  # "don't suggest this again"


@router.post("/recipes/{recipe_id}/feedback")
def recipe_feedback(recipe_id: int, body: FeedbackIn, user: User = Depends(customer), session: Session = Depends(get_session)):
    """Thumbs up/down shape future plans; 'never' removes a recipe from future plans for this household."""
    if not session.get(Recipe, recipe_id):
        raise HTTPException(404, "Recipe not found")
    h = _household(session, user)
    fb = session.exec(select(RecipeFeedback).where(RecipeFeedback.household_id == h.id,
                                                   RecipeFeedback.recipe_id == recipe_id)).first()
    if body.vote == 0 and not body.never:
        if fb:
            session.delete(fb)
            session.commit()
        return {"recipe_id": recipe_id, "feedback": None}
    fb = fb or RecipeFeedback(household_id=h.id, recipe_id=recipe_id)
    fb.vote, fb.never = max(-1, min(1, body.vote)), body.never
    session.add(fb)
    session.commit()
    return {"recipe_id": recipe_id, "feedback": "never" if fb.never else "up" if fb.vote > 0 else "down"}

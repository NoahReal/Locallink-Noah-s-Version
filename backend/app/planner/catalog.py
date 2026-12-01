"""Load DB rows into the engine's in-memory Catalog for one store, and persist plans."""
from __future__ import annotations

import json
import math
from datetime import date, datetime, timedelta

from sqlmodel import Session, select

from ..timeutil import ATLANTIC, utcnow
from ..models import (Deal, Household, RecipeFeedback, MealPlan, MealPlanItem, Product, ProductTag, Recipe,
                      RecipeIngredient, ShoppingListItem, Store, StoreInventory)
from ..seed.data import BANNER_PRICE_FACTOR, FLYER_BANNER
from ..tastes import tags_for
from .engine import P, Catalog, Profile, R, PlanResult, build_plan, build_week

ORIGIN = {"L": "local_atlantic", "C": "canadian", "I": "import"}


def week_start(d: date | None = None) -> date:
    """Monday of the planning week. From Saturday on, shoppers are planning the week ahead."""
    d = d or datetime.now(ATLANTIC).date()
    monday = d - timedelta(days=d.weekday())
    return monday + timedelta(days=7) if d.weekday() >= 5 else monday


def active_deals(session: Session, store: Store, now: datetime | None = None) -> list[Deal]:
    now = now or utcnow()
    rows = session.exec(
        select(Deal).where(Deal.starts_at <= now, Deal.ends_at >= now)
    ).all()
    flyer = FLYER_BANNER.get(store.banner, "Sobeys")
    return [d for d in rows if d.store_id == store.id or (d.store_id is None and d.banner in (None, flyer))]


def load_catalog(session: Session, store: Store) -> Catalog:
    factor = BANNER_PRICE_FACTOR.get(store.banner, 1.0)
    tags: dict[int, list[ProductTag]] = {}
    for t in session.exec(select(ProductTag)).all():
        tags.setdefault(t.product_id, []).append(t)
    inv = {i.product_id: i for i in session.exec(select(StoreInventory).where(StoreInventory.store_id == store.id)).all()}
    products: dict[int, P] = {}
    for p in session.exec(select(Product)).all():
        pt = tags.get(p.id, [])
        i = inv.get(p.id)
        push = 0.0
        if i:
            overstock = max(0.0, min(1.0, i.on_hand / max(i.expected_weekly_sales, 1) - 1.0))
            push = max(i.push_weight, overstock if p.perishable else overstock * 0.5)
        products[p.id] = P(
            id=p.id, key=p.key, name=p.name, swap_group=p.swap_group,
            price=round(p.regular_price * factor, 2), origin=p.origin, aisle=p.aisle,
            perishable=p.perishable,
            allergens={t.tag for t in pt if t.tag_type == "allergen"},
            diets={t.tag for t in pt if t.tag_type == "diet" and t.verified},
            reviewed=all(t.verified for t in pt),
            in_stock=i.in_stock if i else True, push=round(push, 2), brand=p.brand,
        )
    for d in active_deals(session, store):
        p = products.get(d.product_id)
        if p and d.deal_price < p.price - 0.005 and (p.deal_price is None or d.deal_price < p.deal_price):
            p.deal_price, p.deal_type, p.deal_id = round(d.deal_price, 2), d.type, d.id
        if p and d.scene_points:
            p.scene_points = max(p.scene_points, d.scene_points)
    ings: dict[int, list[tuple[int, float]]] = {}
    for ri in session.exec(select(RecipeIngredient)).all():
        ings.setdefault(ri.recipe_id, []).append((ri.product_id, ri.packs))
    recipes = {
        r.id: R(r.id, r.key, r.title, r.cuisine, r.protein, r.cook_min, r.difficulty,
                r.kid_friendly, r.healthy, ings.get(r.id, []), r.meal,
                tags_for(r.key, r.title, r.cuisine, r.protein, r.meal))
        for r in session.exec(select(Recipe)).all()
    }
    return Catalog(products, recipes)


def profile_of(h: Household, session: Session | None = None) -> Profile:
    liked, disliked, never = set(), set(), set()
    if session is not None and h.id is not None:
        for f in session.exec(select(RecipeFeedback).where(RecipeFeedback.household_id == h.id)).all():
            if f.never:
                never.add(f.recipe_id)
            elif f.vote > 0:
                liked.add(f.recipe_id)
            elif f.vote < 0:
                disliked.add(f.recipe_id)
    return Profile(
        adults=h.adults, kids=h.kids, budget=h.budget_weekly, flex_pct=h.budget_flex_pct,
        price_sensitivity=h.price_sensitivity, allergens=h.allergen_set(), diets=h.diet_set(),
        cuisines=h.cuisine_set(), dislikes=h.dislike_set(), max_cook_min=h.max_cook_min,
        skill=h.skill, dinners=h.dinners_per_week, lunch_leftovers=h.lunch_leftovers,
        prefer_local=h.prefer_local, prefer_points=h.prefer_points, reduce_waste=h.reduce_waste,
        kid_friendly=h.kid_friendly, healthy=h.healthy, pantry=h.pantry_set(),
        plan_breakfast=h.plan_breakfast, plan_lunch=h.plan_lunch, plan_snacks=h.plan_snacks,
        breakfasts=h.breakfasts_per_week, lunches=h.lunches_per_week, snacks=h.snacks_per_week,
        liked=liked, disliked=disliked, never=never,
    )


def save_plan(session: Session, h: Household, store: Store, result: PlanResult,
              created_at: datetime | None = None, wk: date | None = None) -> MealPlan:
    for old in session.exec(select(MealPlan).where(MealPlan.household_id == h.id, MealPlan.current == True)).all():  # noqa: E712
        old.current = False
        session.add(old)
    plan = MealPlan(
        household_id=h.id, store_id=store.id, week_start=wk or week_start(),
        total_cost=result.total_cost, regular_cost=result.regular_cost, est_points=result.est_points,
        budget=round(result.budget, 2), over_budget=result.over_budget,
        created_at=created_at or utcnow(),
    )
    session.add(plan)
    session.flush()
    for m in [*result.meals, *result.extras]:
        swap_from = {sub.id: (orig.id, why) for orig, sub, why in m.swaps}
        lines = [{"pid": p.id, "packs": round(pk, 3), "from_pid": swap_from.get(p.id, (None,))[0],
                  "why": swap_from.get(p.id, (None, None))[1]} for p, pk in m.lines]
        lines += [{"pid": p.id, "packs": 0, "pantry": True} for p in m.pantry]
        session.add(MealPlanItem(plan_id=plan.id, day=m.day, recipe_id=m.recipe.id, locked=m.locked,
                                 cost=m.cost, reasons=json.dumps(m.reasons), lines=json.dumps(lines),
                                 slot=m.slot, covers=",".join(str(d) for d in m.covers)))
    # shopping list from the basket we priced
    cat_products = {p.id: p for m in [*result.meals, *result.extras] for p, _ in m.lines}
    for pid, packs in result.basket.items():
        p = cat_products[pid]
        session.add(ShoppingListItem(
            plan_id=plan.id, product_id=pid, packs=max(1, math.ceil(packs - 1e-6)),
            unit_price=p.unit_price, regular_price=p.price, deal_id=p.deal_id, deal_type=p.deal_type,
        ))
    return plan


def generate_for_household(session: Session, h: Household, locked: dict[int, int] | None = None,
                           anchors: set[int] | None = None, exclude: set[int] | None = None) -> MealPlan:
    store = session.get(Store, h.store_id)
    cat = load_catalog(session, store)
    result = build_week(cat, profile_of(h, session), locked=locked, anchors=anchors, exclude=exclude)
    plan = save_plan(session, h, store, result)
    session.commit()
    session.refresh(plan)
    plan._excluded = result.excluded  # type: ignore[attr-defined]
    return plan

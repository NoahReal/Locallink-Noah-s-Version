"""Head-office admin API: analytics (aggregate only), deals, products, verification queue, recipes."""
from __future__ import annotations

import csv
import io
import json
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta

from fastapi import APIRouter, Body, Depends, HTTPException
from pydantic import BaseModel
from sqlmodel import Session, select

from ..auth import require_role
from ..config import K_ANON_MIN
from ..db import get_session
from ..models import (City, Deal, Household, MealPlan, MealPlanItem, Product, ProductTag, Recipe,
                      RecipeIngredient, ShoppingListItem, Store, StoreInventory, User)
from ..seed.seed import generate_deals
from ..serialize import product_json, recipe_json, store_json, tags_by_product
from ..timeutil import ATLANTIC, iso, to_utc_naive, utcnow

router = APIRouter(prefix="/api/admin", tags=["admin"])
admin = require_role("admin")
_week_counter = {"n": 0}


REGIONS = [("Atlantic Canada", {"NS", "NB", "PE", "NL"}), ("Quebec", {"QC"}), ("Ontario", {"ON"}),
           ("Prairies", {"MB", "SK", "AB"}), ("British Columbia", {"BC"})]


@router.get("/overview")
def overview(user: User = Depends(admin), session: Session = Depends(get_session)):
    """Aggregate results. Synthetic sample households carry a weight (how many households each stands for), so
    totals match the store network while averages and shares come straight from planner-built plans."""
    cutoff = utcnow() - timedelta(days=7)
    households = session.exec(select(Household).where(Household.completed_onboarding == True)).all()  # noqa: E712
    hw = {h.id: (h.weight or 1.0) for h in households}
    plans = session.exec(select(MealPlan)).all()
    pw = {p.id: hw.get(p.household_id, 1.0) for p in plans}
    W = lambda ps: sum(pw[p.id] for p in ps)  # noqa: E731
    wavg = lambda ps, f: round(sum(pw[p.id] * f(p) for p in ps) / max(W(ps), 1e-9), 2) if ps else None  # noqa: E731
    recent = {p.id for p in plans if p.created_at >= cutoff}
    this_week = [p for p in plans if p.id in recent]
    products = {p.id: p for p in session.exec(select(Product)).all()}
    stores = {s.id: s for s in session.exec(select(Store)).all()}
    cities = {c.id: c for c in session.exec(select(City)).all()}
    items = session.exec(select(ShoppingListItem)).all()
    plan_by_id = {p.id: p for p in plans}

    md_items = [i for i in items if i.deal_type == "markdown"]
    md_units = sum(i.packs * pw[i.plan_id] for i in md_items)
    shrink_avoided = sum(i.packs * i.regular_price * pw[i.plan_id] for i in md_items) * 0.7  # assume 70% would have been written off
    total_spend = sum(i.unit_price * i.packs * pw[i.plan_id] for i in items) or 1
    local_spend = sum(i.unit_price * i.packs * pw[i.plan_id] for i in items if products[i.product_id].origin == "local_atlantic")
    deal_mix = Counter()
    for i in items:
        deal_mix[i.deal_type or "regular"] += pw[i.plan_id]

    # overstock moved: planned packs of products the store had >130% of expected weekly sales
    inv = session.exec(select(StoreInventory)).all()
    over = {(i.store_id, i.product_id) for i in inv if i.on_hand > i.expected_weekly_sales * 1.3 or i.push_weight > 0}
    overstock_moved = sum(i.packs * pw[i.plan_id] for i in items
                          if (plan_by_id[i.plan_id].store_id, i.product_id) in over and i.plan_id in recent)

    # time series (last 6 weeks, by day)
    today = date.today()
    by_day = defaultdict(lambda: {"plans": 0.0, "savings": 0.0})
    for p in plans:
        d = p.created_at.date()
        if (today - d).days <= 41:
            by_day[d]["plans"] += pw[p.id]
            by_day[d]["savings"] += (p.regular_cost - p.total_cost) * pw[p.id]
    series = []
    for k in range(41, -1, -1):
        d = today - timedelta(days=k)
        v = by_day.get(d, {"plans": 0, "savings": 0})
        series.append({"date": d.isoformat(), "plans": round(v["plans"]), "savings": round(v["savings"], 2)})

    top = Counter()
    for i in items:
        if i.plan_id in recent:
            top[i.product_id] += i.packs * pw[i.plan_id]
    top_items = [{"name": products[pid].name, "key": products[pid].key, "packs": round(n), "category": products[pid].category}
                 for pid, n in top.most_common(10)]

    # households and plans by city and by store, with k-anonymity: hide groups with < K households
    hh_city, hh_store = Counter(), Counter()
    for h in households:
        hh_city[h.city_id] += hw[h.id]
        hh_store[h.store_id] += hw[h.id]
    plans_by_city, plans_by_store = defaultdict(list), defaultdict(list)
    for p in plans:
        plans_by_store[p.store_id].append(p)
        plans_by_city[stores[p.store_id].city_id].append(p)

    city_rows = []
    for cid, cp in plans_by_city.items():
        c = cities[cid]
        n_h = round(hh_city.get(cid, 0))
        hidden = n_h < K_ANON_MIN
        city_rows.append({
            "city": c.name.split(" (")[0], "province": c.province, "households": None if hidden else n_h,
            "plans": None if hidden else round(W(cp)),
            "avg_savings": None if hidden else wavg(cp, lambda p: p.regular_cost - p.total_cost),
            "avg_spend": None if hidden else wavg(cp, lambda p: p.total_cost),
            "suppressed": hidden,
        })
    city_rows.sort(key=lambda r: (r["suppressed"], -(r["plans"] or 0)))

    region_rows = []
    for name, provs in REGIONS:
        rp = [p for p in plans if cities[stores[p.store_id].city_id].province in provs]
        n_h = round(sum(hw[h.id] for h in households if h.city_id in cities and cities[h.city_id].province in provs))
        n_st = sum(1 for sid in plans_by_store if cities[stores[sid].city_id].province in provs)
        region_rows.append({"region": name, "households": n_h, "stores": n_st, "plans": round(W(rp)),
                            "avg_spend": wavg(rp, lambda p: p.total_cost), "avg_savings": wavg(rp, lambda p: p.regular_cost - p.total_cost)})

    store_rows = []
    for sid, sp in plans_by_store.items():
        s = stores[sid]
        n = round(hh_store.get(sid, 0))
        if n < K_ANON_MIN:
            continue
        wk = [p for p in sp if p.id in recent]
        store_rows.append({**store_json(s, session), "households": n, "plans_this_week": round(W(wk)),
                           "suppressed": False, "plans_all_time": round(W(sp))})

    pending = len(session.exec(select(ProductTag).where(ProductTag.verified == False)).all())  # noqa: E712
    return {
        "kpis": {
            "households": round(sum(hw.values())), "plans_this_week": round(W(this_week)), "plans_total": round(W(plans)),
            "stores_active": sum(1 for sid in plans_by_store), "cities_active": len(plans_by_city),
            "avg_savings": wavg(plans, lambda p: p.regular_cost - p.total_cost) or 0,
            "avg_spend": wavg(plans, lambda p: p.total_cost) or 0,
            "within_budget_pct": round(100 * sum(pw[p.id] for p in plans if not p.over_budget) / max(W(plans), 1e-9)),
            "markdown_units": round(md_units), "shrink_avoided": round(shrink_avoided, 2),
            "local_share_pct": round(100 * local_spend / total_spend, 1), "overstock_moved": round(overstock_moved),
            "pending_verification": pending,
        },
        "series": series, "top_items": top_items,
        "deal_mix": [{"type": k, "count": round(v)} for k, v in deal_mix.most_common()],
        "cities": city_rows, "regions": region_rows, "stores": store_rows, "k_anon_min": K_ANON_MIN,
    }


# ------------------------------------------------------------------ deals
@router.get("/deals")
def list_deals(type: str | None = None, active_only: bool = True, user: User = Depends(admin),
               session: Session = Depends(get_session)):
    now = utcnow()
    rows = []
    for d in session.exec(select(Deal).order_by(Deal.id.desc())).all():
        if type and d.type != type:
            continue
        if active_only and not (d.starts_at <= now <= d.ends_at):
            continue
        p = session.get(Product, d.product_id)
        st = session.get(Store, d.store_id) if d.store_id else None
        rows.append({**d.model_dump(), "starts_at": iso(d.starts_at), "ends_at": iso(d.ends_at),
                     "product": product_json(p), "store_name": st.name if st else None,
                     "pct_off": round((1 - d.deal_price / p.regular_price) * 100)})
    return rows


class DealIn(BaseModel):
    product_id: int
    type: str = "flyer"
    deal_price: float
    banner: str | None = "Sobeys"
    store_id: int | None = None
    scene_points: int = 0
    days: int = 7


def _validate(session: Session, body: DealIn) -> Product:
    p = session.get(Product, body.product_id)
    if not p:
        raise HTTPException(400, "Unknown product")
    if body.type not in ("flyer", "scene_plus", "markdown"):
        raise HTTPException(400, "type must be flyer, scene_plus or markdown")
    if body.deal_price <= 0 or body.deal_price > p.regular_price * 1.05:
        raise HTTPException(400, "Deal price must be above $0 and not above the regular price (price-parity promise)")
    return p


@router.post("/deals")
def create_deal(body: DealIn, user: User = Depends(admin), session: Session = Depends(get_session)):
    _validate(session, body)
    start = utcnow() - timedelta(minutes=1)
    d = Deal(product_id=body.product_id, type=body.type, deal_price=round(body.deal_price, 2),
             banner=None if body.store_id else body.banner, store_id=body.store_id, scene_points=body.scene_points,
             starts_at=start, ends_at=start + timedelta(days=body.days), created_by=user.email)
    session.add(d)
    session.commit()
    return {"ok": True, "id": d.id}


@router.put("/deals/{deal_id}")
def update_deal(deal_id: int, body: DealIn, user: User = Depends(admin), session: Session = Depends(get_session)):
    d = session.get(Deal, deal_id)
    if not d:
        raise HTTPException(404, "Deal not found")
    _validate(session, body)
    d.product_id, d.type, d.deal_price, d.scene_points = body.product_id, body.type, round(body.deal_price, 2), body.scene_points
    d.banner, d.store_id = (None if body.store_id else body.banner), body.store_id
    d.ends_at = d.starts_at + timedelta(days=body.days)
    session.add(d)
    session.commit()
    return {"ok": True}


@router.delete("/deals/{deal_id}")
def delete_deal(deal_id: int, user: User = Depends(admin), session: Session = Depends(get_session)):
    d = session.get(Deal, deal_id)
    if not d:
        raise HTTPException(404, "Deal not found")
    session.delete(d)
    session.commit()
    return {"ok": True}


@router.post("/deals/import")
def import_deals(csv_text: str = Body(..., media_type="text/plain"), user: User = Depends(admin),
                 session: Session = Depends(get_session)):
    """CSV columns: product_key,type,deal_price[,banner][,scene_points][,days]: how a flyer feed would plug in."""
    products = {p.key: p for p in session.exec(select(Product)).all()}
    created, errors = 0, []
    for n, row in enumerate(csv.DictReader(io.StringIO(csv_text.strip())), start=2):
        try:
            p = products[row["product_key"].strip()]
            body = DealIn(product_id=p.id, type=row.get("type", "flyer").strip() or "flyer",
                          deal_price=float(row["deal_price"]), banner=(row.get("banner") or "Sobeys").strip(),
                          scene_points=int(row.get("scene_points") or 0), days=int(row.get("days") or 7))
            _validate(session, body)
            start = utcnow() - timedelta(minutes=1)
            session.add(Deal(product_id=p.id, type=body.type, deal_price=body.deal_price, banner=body.banner,
                             scene_points=body.scene_points, starts_at=start, ends_at=start + timedelta(days=body.days),
                             created_by=user.email))
            created += 1
        except KeyError as e:
            errors.append(f"Line {n}: unknown product or missing column {e}")
        except HTTPException as e:
            errors.append(f"Line {n}: {e.detail}")
        except (ValueError, TypeError) as e:
            errors.append(f"Line {n}: {e}")
    session.commit()
    return {"created": created, "errors": errors}


@router.post("/rotate-week")
def rotate_week(user: User = Depends(admin), session: Session = Depends(get_session)):
    """Demo helper: publish a fresh synthetic flyer (keeps manually-created deals)."""
    _week_counter["n"] += 1
    n = generate_deals(session, _week_counter["n"])
    return {"ok": True, "deals": n, "week": _week_counter["n"]}


# ------------------------------------------------------------------ products & verification
@router.get("/products")
def products(user: User = Depends(admin), session: Session = Depends(get_session)):
    tags = tags_by_product(session)
    inv = defaultdict(list)
    for i in session.exec(select(StoreInventory)).all():
        inv[i.product_id].append(i)
    out = []
    for p in session.exec(select(Product).order_by(Product.category, Product.name)).all():
        rows = inv[p.id]
        d = product_json(p, tags.get(p.id, []))
        d["stores_out"] = sum(1 for i in rows if not i.in_stock)
        d["stores_overstocked"] = sum(1 for i in rows if i.on_hand > i.expected_weekly_sales * 1.3)
        d["pending_tags"] = sum(1 for t in tags.get(p.id, []) if not t.verified)
        out.append(d)
    return out


class PriceIn(BaseModel):
    regular_price: float


@router.patch("/products/{product_id}")
def set_price(product_id: int, body: PriceIn, user: User = Depends(admin), session: Session = Depends(get_session)):
    p = session.get(Product, product_id)
    if not p or body.regular_price <= 0:
        raise HTTPException(400, "Invalid product or price")
    p.regular_price = round(body.regular_price, 2)
    session.add(p)
    session.commit()
    return {"ok": True}


@router.get("/verification")
def verification(user: User = Depends(admin), session: Session = Depends(get_session)):
    rows = defaultdict(list)
    for t in session.exec(select(ProductTag).where(ProductTag.verified == False)).all():  # noqa: E712
        rows[t.product_id].append({"id": t.id, "tag_type": t.tag_type, "tag": t.tag})
    out = []
    for pid, tags in rows.items():
        p = session.get(Product, pid)
        used_in = session.exec(select(RecipeIngredient).where(RecipeIngredient.product_id == pid)).all()
        out.append({"product": product_json(p), "tags": sorted(tags, key=lambda t: (t["tag_type"], t["tag"])),
                    "recipes_affected": len(used_in),
                    "source": "Supplier spec sheet (new listing)"})
    return out


class ReviewIn(BaseModel):
    approve: bool


@router.post("/verification/{tag_id}")
def review_tag(tag_id: int, body: ReviewIn, user: User = Depends(admin), session: Session = Depends(get_session)):
    t = session.get(ProductTag, tag_id)
    if not t:
        raise HTTPException(404, "Tag not found")
    if body.approve:
        t.verified, t.verified_by, t.verified_at = True, user.email, utcnow()
        session.add(t)
    else:
        session.delete(t)  # claim rejected: tag removed from the product
    session.commit()
    return {"ok": True}


@router.post("/verification/product/{product_id}/approve-all")
def approve_all(product_id: int, user: User = Depends(admin), session: Session = Depends(get_session)):
    for t in session.exec(select(ProductTag).where(ProductTag.product_id == product_id, ProductTag.verified == False)).all():  # noqa: E712
        t.verified, t.verified_by, t.verified_at = True, user.email, utcnow()
        session.add(t)
    session.commit()
    return {"ok": True}


@router.get("/recipes")
def recipes(user: User = Depends(admin), session: Session = Depends(get_session)):
    plan_counts = Counter(i.recipe_id for i in session.exec(select(MealPlanItem)).all())
    out = []
    for r in session.exec(select(Recipe).order_by(Recipe.title)).all():
        ings = session.exec(select(RecipeIngredient).where(RecipeIngredient.recipe_id == r.id)).all()
        names = [session.get(Product, i.product_id).name for i in ings]
        out.append({**recipe_json(r), "ingredients": names, "times_planned": plan_counts.get(r.id, 0)})
    return out

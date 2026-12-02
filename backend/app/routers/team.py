"""Store teammate API (Restock Pulse, planned demand, markdowns). Scoped to the teammate's store;
admins may pass ?store_id= to view any store."""
from __future__ import annotations

import json
import math
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlmodel import Session, select

from ..auth import require_role
from ..db import get_session
from ..models import Deal, Household, MealPlan, MealPlanItem, MissingReport, Product, Store, StoreInventory, User
from ..planner.catalog import active_deals
from ..serialize import product_json, store_json
from ..timeutil import ATLANTIC, iso, to_utc_naive, utcnow
from .customer import AISLES

router = APIRouter(prefix="/api/team", tags=["teammate"])
team = require_role("teammate", "admin")


def _store(session: Session, user: User, store_id: int | None) -> Store:
    sid = store_id if (user.role == "admin" and store_id) else user.store_id
    if user.role == "admin" and not sid:
        sid = 1
    st = session.get(Store, sid) if sid else None
    if not st:
        raise HTTPException(400, "No store assigned to this teammate")
    return st


def _planned_demand(session: Session, store: Store) -> dict[int, dict]:
    """Packs of each product in this week's current plans at this store (privacy: aggregate only)."""
    plans = session.exec(select(MealPlan).where(MealPlan.store_id == store.id, MealPlan.current == True,  # noqa: E712
                                                MealPlan.created_at >= utcnow() - timedelta(days=7))).all()
    out: dict[int, dict] = {}
    weights = _weights(session, plans)
    for p in plans:
        w = weights.get(p.household_id, 1.0)  # a synthetic sample household stands for `weight` households
        for it in session.exec(select(MealPlanItem).where(MealPlanItem.plan_id == p.id)).all():
            for ln in json.loads(it.lines):
                if ln.get("pantry"):
                    continue
                d = out.setdefault(ln["pid"], {"packs": 0.0, "households": {}})
                d["packs"] += ln["packs"] * w
                d["households"][p.household_id] = w
    return out


def _weights(session: Session, plans) -> dict[int, float]:
    ids = {p.household_id for p in plans}
    return {h.id: (h.weight or 1.0) for h in session.exec(select(Household).where(Household.id.in_(ids))).all()} if ids else {}


@router.get("/overview")
def overview(store_id: int | None = None, user: User = Depends(team), session: Session = Depends(get_session)):
    st = _store(session, user, store_id)
    open_reports = session.exec(select(MissingReport).where(MissingReport.store_id == st.id, MissingReport.resolved == False)).all()  # noqa: E712
    deals = active_deals(session, st)
    plans = session.exec(select(MealPlan).where(MealPlan.store_id == st.id, MealPlan.current == True,  # noqa: E712
                                                MealPlan.created_at >= utcnow() - timedelta(days=7))).all()
    return {
        "store": store_json(st, session),
        "open_reports": len(open_reports), "products_reported": len({r.product_id for r in open_reports}),
        "markdowns_live": sum(1 for d in deals if d.type == "markdown"),
        "plans_this_week": round(sum(_weights(session, plans).get(p.household_id, 1.0) for p in plans)),
    }


@router.get("/restock")
def restock(store_id: int | None = None, user: User = Depends(team), session: Session = Depends(get_session)):
    st = _store(session, user, store_id)
    reports = session.exec(select(MissingReport).where(MissingReport.store_id == st.id, MissingReport.resolved == False)).all()  # noqa: E712
    demand = _planned_demand(session, st)
    inv = {i.product_id: i for i in session.exec(select(StoreInventory).where(StoreInventory.store_id == st.id)).all()}
    agg: dict[int, dict] = {}
    for r in reports:
        a = agg.setdefault(r.product_id, {"count": 0, "first": r.reported_at, "last": r.reported_at})
        a["count"] += 1
        a["first"], a["last"] = min(a["first"], r.reported_at), max(a["last"], r.reported_at)
    rows = []
    now = utcnow()
    for pid, a in agg.items():
        p = session.get(Product, pid)
        i = inv.get(pid)
        planned = demand.get(pid, {}).get("packs", 0)
        minutes = (now - a["last"]).total_seconds() / 60
        recency = max(0.2, 1 - minutes / 480)
        # priority: shopper signals, weighted by recency, plus planned demand this week
        score = round(a["count"] * 10 * recency + planned * 2 + (5 if p.perishable else 0), 1)
        rows.append({
            "product": product_json(p), "aisle_label": AISLES.get(p.aisle, p.aisle), "reports": a["count"],
            "first_reported": iso(a["first"]), "last_reported": iso(a["last"]),
            "on_hand": i.on_hand if i else None, "in_stock": i.in_stock if i else True,
            "planned_packs": math.ceil(planned), "priority": score,
            "likely": "In backroom: restock shelf" if (i and i.on_hand > 0 and i.in_stock) else "Truly out: reorder",
        })
    rows.sort(key=lambda r: -r["priority"])
    return {"store": store_json(st, session), "queue": rows}


class ResolveIn(BaseModel):
    resolution: str  # restocked | out


@router.post("/restock/{product_id}/resolve")
def resolve_report(product_id: int, body: ResolveIn, store_id: int | None = None, user: User = Depends(team),
                   session: Session = Depends(get_session)):
    if body.resolution not in ("restocked", "out"):
        raise HTTPException(400, "resolution must be 'restocked' or 'out'")
    st = _store(session, user, store_id)
    for r in session.exec(select(MissingReport).where(MissingReport.store_id == st.id, MissingReport.product_id == product_id,
                                                      MissingReport.resolved == False)).all():  # noqa: E712
        r.resolved, r.resolution = True, body.resolution
        session.add(r)
    inv = session.exec(select(StoreInventory).where(StoreInventory.store_id == st.id, StoreInventory.product_id == product_id)).first()
    if inv:
        inv.in_stock = body.resolution == "restocked"
        if body.resolution == "out":
            inv.on_hand = 0
        session.add(inv)
    session.commit()
    return {"ok": True}


@router.get("/demand")
def demand(store_id: int | None = None, user: User = Depends(team), session: Session = Depends(get_session)):
    """What shoppers have planned this week vs. what's on hand: pull forward or re-order."""
    st = _store(session, user, store_id)
    dem = _planned_demand(session, st)
    inv = {i.product_id: i for i in session.exec(select(StoreInventory).where(StoreInventory.store_id == st.id)).all()}
    rows = []
    for p in session.exec(select(Product)).all():
        i = inv.get(p.id)
        d = dem.get(p.id)
        planned = math.ceil(d["packs"]) if d else 0
        on_hand = i.on_hand if i else 0
        expected = i.expected_weekly_sales if i else 0
        cover = on_hand - planned
        if planned == 0 and not (i and (i.push_weight > 0 or on_hand > expected * 1.4)):
            continue
        status = ("Re-order" if cover < 0 else "Pull forward from backroom" if planned > on_hand * 0.5
                  else "Overstock: consider markdown" if on_hand > expected * 1.4 else "OK")
        rows.append({
            "product": product_json(p), "planned_packs": planned,
            "households": round(sum(d["households"].values())) if d else 0, "on_hand": on_hand, "expected_weekly": expected,
            "push_weight": i.push_weight if i else 0, "in_stock": i.in_stock if i else True, "status": status,
        })
    rows.sort(key=lambda r: (r["status"] == "OK", -r["planned_packs"]))
    return {"store": store_json(st, session), "rows": rows}


class PushIn(BaseModel):
    push_weight: float


@router.patch("/inventory/{product_id}")
def set_push(product_id: int, body: PushIn, store_id: int | None = None, user: User = Depends(team),
             session: Session = Depends(get_session)):
    st = _store(session, user, store_id)
    inv = session.exec(select(StoreInventory).where(StoreInventory.store_id == st.id, StoreInventory.product_id == product_id)).first()
    if not inv:
        raise HTTPException(404, "Not stocked here")
    inv.push_weight = max(0.0, min(1.0, body.push_weight))
    session.add(inv)
    session.commit()
    return {"ok": True, "push_weight": inv.push_weight}


@router.get("/markdowns")
def list_markdowns(store_id: int | None = None, user: User = Depends(team), session: Session = Depends(get_session)):
    st = _store(session, user, store_id)
    rows = []
    for d in active_deals(session, st):
        if d.type != "markdown":
            continue
        p = session.get(Product, d.product_id)
        rows.append({"id": d.id, "product": product_json(p), "deal_price": d.deal_price,
                     "regular_price": p.regular_price, "pct_off": round((1 - d.deal_price / p.regular_price) * 100),
                     "ends_at": iso(d.ends_at), "qty_available": d.qty_available, "created_by": d.created_by})
    return {"store": store_json(st, session), "markdowns": rows,
            "perishables": [product_json(p) for p in session.exec(select(Product).where(Product.perishable == True)).all()]}  # noqa: E712


class MarkdownIn(BaseModel):
    product_id: int
    pct_off: int = 30
    qty: int = 6
    until: str = "tonight"  # tonight | tomorrow


@router.post("/markdowns")
def create_markdown(body: MarkdownIn, store_id: int | None = None, user: User = Depends(team),
                    session: Session = Depends(get_session)):
    st = _store(session, user, store_id)
    p = session.get(Product, body.product_id)
    if not p:
        raise HTTPException(404, "Unknown product")
    if not 10 <= body.pct_off <= 75:
        raise HTTPException(400, "Markdowns must be between 10% and 75% off")
    end_local = datetime.now(ATLANTIC).replace(hour=23, minute=59, second=0, microsecond=0)
    if body.until == "tomorrow":
        end_local += timedelta(days=1)
    d = Deal(product_id=p.id, store_id=st.id, type="markdown", deal_price=round(p.regular_price * (1 - body.pct_off / 100), 2),
             starts_at=utcnow() - timedelta(minutes=1), ends_at=to_utc_naive(end_local), qty_available=body.qty,
             created_by=user.email)
    session.add(d)
    session.commit()
    return {"ok": True, "id": d.id}


@router.delete("/markdowns/{deal_id}")
def end_markdown(deal_id: int, store_id: int | None = None, user: User = Depends(team), session: Session = Depends(get_session)):
    st = _store(session, user, store_id)
    d = session.get(Deal, deal_id)
    if not d or d.store_id != st.id or d.type != "markdown":
        raise HTTPException(404, "Markdown not found")
    d.ends_at = utcnow() - timedelta(seconds=1)
    session.add(d)
    session.commit()
    return {"ok": True}

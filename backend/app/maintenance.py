"""Housekeeping for the public demo: expire old guest accounts and rate-limit guest creation."""
from __future__ import annotations

import threading
import time
from collections import defaultdict, deque
from datetime import timedelta

from sqlmodel import Session, delete, select

from .config import GUEST_MAX_PER_IP_PER_HOUR, GUEST_TTL_HOURS
from .models import Household, MealPlan, MealPlanItem, RecipeFeedback, ShoppingListItem, User
from .timeutil import utcnow

_hits: dict[str, deque] = defaultdict(deque)
_lock = threading.Lock()


def guest_allowed(ip: str) -> bool:
    """Sliding one-hour window per client IP."""
    now = time.monotonic()
    with _lock:
        q = _hits[ip]
        while q and now - q[0] > 3600:
            q.popleft()
        if len(q) >= GUEST_MAX_PER_IP_PER_HOUR:
            return False
        q.append(now)
        return True


def purge_guests(session: Session, older_than_hours: float = GUEST_TTL_HOURS) -> int:
    """Delete guest users (and everything hanging off them) older than the TTL."""
    cutoff = utcnow() - timedelta(hours=older_than_hours)
    guests = session.exec(select(User).where(User.guest == True, User.created_at < cutoff)).all()  # noqa: E712
    if not guests:
        return 0
    uids = [u.id for u in guests]
    hids = [h.id for h in session.exec(select(Household).where(Household.user_id.in_(uids))).all()]
    pids = [p.id for p in session.exec(select(MealPlan).where(MealPlan.household_id.in_(hids))).all()] if hids else []
    if pids:
        session.exec(delete(ShoppingListItem).where(ShoppingListItem.plan_id.in_(pids)))
        session.exec(delete(MealPlanItem).where(MealPlanItem.plan_id.in_(pids)))
        session.exec(delete(MealPlan).where(MealPlan.id.in_(pids)))
    if hids:
        session.exec(delete(RecipeFeedback).where(RecipeFeedback.household_id.in_(hids)))
        session.exec(delete(Household).where(Household.id.in_(hids)))
    session.exec(delete(User).where(User.id.in_(uids)))
    session.commit()
    return len(uids)

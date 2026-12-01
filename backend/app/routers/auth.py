import uuid

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field
from sqlmodel import Session, select

from ..auth import current_user, make_token, verify_password
from ..config import COOKIE_NAME, COOKIE_SECURE, JWT_TTL_HOURS
from ..db import get_session
from ..models import Household, Store, User
from ..maintenance import guest_allowed, purge_guests
from ..planner.catalog import generate_for_household

router = APIRouter(prefix="/api/auth", tags=["auth"])

DEMO_ACCOUNTS = [
    {"email": "priya@demo.ca", "password": "demo1234", "role": "customer",
     "label": "Priya · family of 4, Halifax", "note": "Peanut allergy, $180/week, loves local"},
    {"email": "doug@demo.ca", "password": "demo1234", "role": "customer",
     "label": "Doug & Marie · retirees, Amherst", "note": "Large text + printable list"},
    {"email": "sam@demo.ca", "password": "demo1234", "role": "customer",
     "label": "Sam · student, Moncton", "note": "Vegetarian, $70/week, Scene+ points"},
    {"email": "new@demo.ca", "password": "demo1234", "role": "customer",
     "label": "New shopper", "note": "Start the 10-question setup from scratch"},
    {"email": "jordan@demo.ca", "password": "team1234", "role": "teammate",
     "label": "Jordan · teammate, Spring Garden", "note": "Restock queue, markdowns, demand"},
    {"email": "admin@demo.ca", "password": "admin1234", "role": "admin",
     "label": "Admin · head office", "note": "Deals, verification, analytics"},
]


class LoginIn(BaseModel):
    email: str
    password: str


class DemoSignIn(BaseModel):
    # Only a first name, and only to say hello. The demo sign-in form never sends the email or password.
    name: str = Field(default="", max_length=40)


def me_json(u: User, session: Session) -> dict:
    h = session.exec(select(Household).where(Household.user_id == u.id)).first()
    store = session.get(Store, u.store_id) if u.store_id else None
    return {
        "id": u.id, "name": u.name, "email": u.email, "role": u.role, "guest": u.guest,
        "example": u.guest and u.email.startswith("guest-"),  # the ready-made Halifax example family
        "store": {"id": store.id, "name": store.name.replace(" (Demo)", "")} if store else None,
        "onboarded": bool(h and h.completed_onboarding),
        "large_text": bool(h and h.large_text),
    }


# Household answers a guest starts with: the Halifax family-of-four example (peanut allergy).
GUEST_TEMPLATE_EMAIL = "priya@demo.ca"
COPY_FIELDS = [
    "adults", "kids", "budget_weekly", "budget_flex_pct", "price_sensitivity", "allergens", "diets", "cuisines",
    "dislikes", "max_cook_min", "skill", "dinners_per_week", "lunch_leftovers", "city_id", "store_id", "prefer_local",
    "prefer_points", "reduce_waste", "kid_friendly", "healthy", "pantry", "plan_breakfast", "plan_lunch", "plan_snacks", "breakfasts_per_week", "lunches_per_week", "snacks_per_week",
]


def _set_cookie(resp: Response, u: User) -> None:
    resp.set_cookie(COOKIE_NAME, make_token(u), httponly=True, samesite="lax", secure=COOKIE_SECURE,
                    max_age=JWT_TTL_HOURS * 3600, path="/")


@router.get("/demo-accounts")
def demo_accounts():
    return DEMO_ACCOUNTS


@router.post("/login")
def login(body: LoginIn, resp: Response, session: Session = Depends(get_session)):
    u = session.exec(select(User).where(User.email == body.email.strip().lower())).first()
    if not u or u.synthetic or not verify_password(body.password, u.password_hash):
        raise HTTPException(401, "That email and password don't match")
    _set_cookie(resp, u)
    return me_json(u, session)


@router.post("/guest")
def guest(request: Request, resp: Response, session: Session = Depends(get_session)):
    """One click, no typing: a temporary shopper with a ready-made week, for demos and first visits."""
    ip = request.client.host if request.client else "unknown"
    if not guest_allowed(ip):
        raise HTTPException(429, "Lots of guest visits from this network right now. Please try again in a few minutes, or use a demo account.")
    purge_guests(session)  # keep the demo database small: guests expire after a day
    u = User(email=f"guest-{uuid.uuid4().hex[:12]}@guest.invalid", name="Guest", password_hash="!", guest=True)
    session.add(u)
    session.flush()
    h = Household(user_id=u.id, completed_onboarding=True)
    tpl_user = session.exec(select(User).where(User.email == GUEST_TEMPLATE_EMAIL)).first()
    tpl = session.exec(select(Household).where(Household.user_id == tpl_user.id)).first() if tpl_user else None
    if tpl:
        for f in COPY_FIELDS:
            setattr(h, f, getattr(tpl, f))
    else:  # fallback if the template household is missing
        first = session.exec(select(Store)).first()
        h.store_id, h.city_id, h.adults, h.kids, h.budget_weekly = first.id, first.city_id, 2, 2, 180
    session.add(h)
    session.commit()
    session.refresh(h)
    generate_for_household(session, h)  # the week is ready before the page loads
    _set_cookie(resp, u)
    return me_json(u, session)


@router.post("/demo-signin")
def demo_signin(body: DemoSignIn, request: Request, resp: Response, session: Session = Depends(get_session)):
    """Demo sign-in: a fresh, temporary shopper who answers the 10 questions themselves.

    Nothing identifying is stored: the browser never sends the email or password typed into the form,
    the account gets a random internal id, and it is deleted with the other guests after a day.
    """
    ip = request.client.host if request.client else "unknown"
    if not guest_allowed(ip):
        raise HTTPException(429, "Lots of sign-ins from this network right now. Please try again in a few minutes.")
    purge_guests(session)
    name = " ".join(body.name.split())[:40] or "Shopper"
    u = User(email=f"demo-{uuid.uuid4().hex[:12]}@guest.invalid", name=name, password_hash="!", guest=True)
    session.add(u)
    session.commit()
    session.refresh(u)
    _set_cookie(resp, u)
    return me_json(u, session)


@router.post("/logout")
def logout(resp: Response):
    resp.delete_cookie(COOKIE_NAME, path="/")
    return {"ok": True}


@router.get("/me")
def me(request: Request, session: Session = Depends(get_session)):
    """Returns null when signed out (a normal state, not an error)."""
    try:
        user = current_user(request, session)
    except HTTPException:
        return None
    return me_json(user, session)

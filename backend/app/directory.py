"""Every real Empire store (frontend/public/data/empire-stores.json, from OpenStreetMap) as a place to plan from.

The 24 pilot stores carry store-level data (stock, same-day markdowns). Any other store a shopper picks is
added on demand: its real name, banner, town and location, priced from the shared catalog with that banner's
price level and the chain-wide flyer and Scene+ offers. Planning works the same way; it just has no
same-day markdowns until that store joins the pilot.
"""
from __future__ import annotations

import json
import os
from functools import lru_cache
from pathlib import Path

from sqlmodel import Session, select

from .models import City, Store

ROOT = Path(__file__).resolve().parents[2]
CANDIDATES = [
    Path(os.getenv("FRONTEND_DIST", ROOT / "frontend" / "dist")) / "data" / "empire-stores.json",
    ROOT / "frontend" / "public" / "data" / "empire-stores.json",
]

# banner code in the directory -> the banner name stored on Store
BANNER_NAME = {"sobeys": "Sobeys", "foodland": "Foodland", "safeway": "Safeway", "iga": "IGA", "freshco": "FreshCo",
               "thrifty": "Thrifty Foods", "farmboy": "Farm Boy", "longos": "Longo's", "tradition": "Marché Tradition",
               "lawtons": "Lawtons Drugs", "needs": "Needs Convenience"}


@lru_cache(maxsize=1)
def directory() -> dict[int, dict]:
    """{directory id: store dict}. Empty if the file isn't there (e.g. a bare backend checkout)."""
    for path in CANDIDATES:
        if path.is_file():
            data = json.loads(path.read_text())
            fields = data["fields"]
            out = {}
            for row in data["stores"]:
                d = dict(zip(fields, row[1:]))
                if d.get("city") and d.get("province"):
                    out[row[0]] = d
            return out
    return {}


def display_name(entry_id: int) -> str:
    """The store's own name, with its street added when the same name appears twice in one town."""
    d = directory()[entry_id]
    twins = [k for k, x in directory().items() if x["name"] == d["name"] and x["city"] == d["city"] and x["province"] == d["province"]]
    if len(twins) > 1 and d.get("street"):
        return f"{d['name']} ({d['street']})"
    if len(twins) > 1:
        return f"{d['name']} #{sorted(twins).index(entry_id) + 1}"
    return d["name"]


def store_for(session: Session, entry_id: int) -> Store | None:
    """The Store row for a directory entry, created the first time someone picks it."""
    d = directory().get(entry_id)
    if not d:
        return None
    city = session.exec(select(City).where(City.name == d["city"], City.province == d["province"])).first()
    if not city:
        # pilot cities are stored with a suffix ("Sydney (Cape Breton)"); reuse them when the base name matches
        for c in session.exec(select(City).where(City.province == d["province"])).all():
            if c.name.split(" (")[0] == d["city"]:
                city = c
                break
    if not city:
        city = City(name=d["city"], province=d["province"], population=0, lat=d["lat"], lng=d["lng"])
        session.add(city)
        session.flush()
    name = display_name(entry_id)
    banner = BANNER_NAME.get(d["banner"], d["banner"].title())
    st = session.exec(select(Store).where(Store.name == name, Store.city_id == city.id)).first()
    if not st:
        st = Store(banner=banner, name=name, city_id=city.id, lat=d["lat"], lng=d["lng"], hours=d.get("hours") or "")
        session.add(st)
        session.commit()
        session.refresh(st)
    return st

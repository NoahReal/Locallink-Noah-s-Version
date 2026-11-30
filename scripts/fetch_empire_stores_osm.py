"""Replace the approximate store directory with real Empire / Sobeys Inc. locations from OpenStreetMap.

Queries the Overpass API once per province (so every store gets its province), keeps the banners the locator
knows, and writes frontend/public/data/empire-stores.json in the same format as build_store_directory.py.
OpenStreetMap data is (c) OpenStreetMap contributors, ODbL; the Stores page credits it.

Usage (needs network access to overpass-api.de):  python scripts/fetch_empire_stores_osm.py
"""
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from datetime import date
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "frontend" / "public" / "data" / "empire-stores.json"
OVERPASS = "https://overpass-api.de/api/interpreter"
PROVINCES = ["NS", "NB", "PE", "NL", "QC", "ON", "MB", "SK", "AB", "BC", "YT", "NT", "NU"]

# brand or name prefix -> banner key (checked in order)
BANNERS = [
    (r"^Sobeys", "sobeys"), (r"^Foodland", "foodland"), (r"^Safeway", "safeway"), (r"^IGA", "iga"),
    (r"FreshCo", "freshco"), (r"^Thrifty Foods", "thrifty"), (r"^Farm Boy", "farmboy"), (r"^Longo", "longos"),
    (r"Tradition", "tradition"), (r"^Lawtons", "lawtons"), (r"^Needs", "needs"),
]
# IGA outside Quebec and New Brunswick is not a Sobeys banner.
IGA_PROVINCES = {"QC", "NB"}

QUERY = """[out:json][timeout:180];
area["ISO3166-2"="CA-{prov}"]->.p;
(
  nwr["shop"]["brand"~"^(Sobeys|Foodland|Safeway|IGA|FreshCo|Chalo! FreshCo|Thrifty Foods|Farm Boy|Longo's|Marché Tradition|Lawtons|Needs)",i](area.p);
  nwr["amenity"="pharmacy"]["brand"~"^Lawtons",i](area.p);
);
out center tags;"""


def banner_of(tags):
    text = tags.get("brand") or tags.get("name") or ""
    for pat, key in BANNERS:
        if re.search(pat, text, re.I):
            return key
    return None


def fetch(prov):
    body = urllib.parse.urlencode({"data": QUERY.format(prov=prov)}).encode()
    req = urllib.request.Request(OVERPASS, data=body, headers={"User-Agent": "family-table-prototype/1.0"})
    with urllib.request.urlopen(req, timeout=240) as r:
        return json.load(r)["elements"]


def main():
    stores = []
    for prov in PROVINCES:
        for attempt in range(3):
            try:
                elements = fetch(prov)
                break
            except Exception as e:  # noqa: BLE001 - report and retry politely
                print(f"{prov}: {e}; retrying", file=sys.stderr)
                time.sleep(30)
        else:
            sys.exit(f"Could not fetch {prov} from Overpass")
        for e in elements:
            tags = e.get("tags", {})
            key = banner_of(tags)
            if not key or (key == "iga" and prov not in IGA_PROVINCES):
                continue
            lat = e.get("lat") or e.get("center", {}).get("lat")
            lng = e.get("lon") or e.get("center", {}).get("lon")
            if lat is None:
                continue
            city = tags.get("addr:city") or ""
            name = tags.get("name") or tags.get("brand") or key
            if city and city.lower() not in name.lower():
                name = f"{name} {city}"
            flags = ""
            if tags.get("healthcare") == "pharmacy" or tags.get("pharmacy") == "yes" or key == "lawtons":
                flags += "p"
            street = " ".join(x for x in (tags.get("addr:housenumber"), tags.get("addr:street")) if x)
            stores.append([key, name, round(lat, 5), round(lng, 5), city, prov, tags.get("opening_hours", ""), flags,
                           street, f"{e['type']}/{e['id']}"])
        print(f"{prov}: {sum(1 for s in stores if s[5] == prov)} stores")
        time.sleep(5)  # be gentle with the public Overpass server
    stores.sort(key=lambda s: (s[5], s[4], s[1]))
    out = {
        "generated": date.today().isoformat(),
        "approximate": False,
        "source": "OpenStreetMap contributors (ODbL), via the Overpass API.",
        "fields": ["banner", "name", "lat", "lng", "city", "province", "hours", "flags", "street", "osm"],
        "stores": [[i + 1, *s] for i, s in enumerate(stores)],
    }
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
    print(f"{len(stores)} stores -> {OUT}")


if __name__ == "__main__":
    main()

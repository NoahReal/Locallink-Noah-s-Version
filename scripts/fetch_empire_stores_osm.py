"""Replace the approximate store directory with real Empire / Sobeys Inc. locations from OpenStreetMap.

Queries the Overpass API once per province (so every store gets its province), keeps the banners the locator
knows, and writes frontend/public/data/empire-stores.json in the same format as build_store_directory.py.
OpenStreetMap data is (c) OpenStreetMap contributors, ODbL; the Stores page credits it.

Usage (needs network access to overpass-api.de):  python scripts/fetch_empire_stores_osm.py
Re-tidy an existing file without downloading (fills missing towns): python scripts/fetch_empire_stores_osm.py --tidy
Each province is cached in scripts/.osm-cache/ as soon as it arrives, so if the run is interrupted, running it
again resumes where it stopped. Quebec and Ontario can take a few minutes each. Delete the cache to start fresh.
"""
import json
import math
import re
import sys
import time
import urllib.parse
import urllib.request
from datetime import date
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "frontend" / "public" / "data" / "empire-stores.json"
OVERPASS = "https://overpass-api.de/api/interpreter"
CACHE = Path(__file__).resolve().parent / ".osm-cache"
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


def nearest_town(lat, lng, prov):
    """Name of the closest known town in the same province (stores without addr:city in OpenStreetMap)."""
    from build_store_directory import TOWNS  # same folder
    best, best_d = "", 1e9
    for name, p, tlat, tlng, *_ in TOWNS:
        if p != prov:
            continue
        d = (tlat - lat) ** 2 + ((tlng - lng) * math.cos(math.radians(lat))) ** 2
        if d < best_d:
            best, best_d = name, d
    return best if best_d < 0.6 ** 2 else ""  # within roughly 65 km


def tidy(stores):
    """Fill missing towns from the nearest known town and make names read '<Banner> <Town>'."""
    for s in stores:
        # s = [id, banner, name, lat, lng, city, province, hours, flags, street, osm]
        if not s[5]:
            s[5] = nearest_town(s[3], s[4], s[6])
        if s[5] and s[5].lower() not in s[2].lower():
            s[2] = f"{s[2]} {s[5]}"
    return stores


def main():
    if "--tidy" in sys.argv:
        data = json.loads(OUT.read_text())
        tidy(data["stores"])
        OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")))
        print(f"tidied {len(data['stores'])} stores; {sum(1 for s in data['stores'] if not s[5])} still without a town")
        return
    stores = []
    CACHE.mkdir(exist_ok=True)
    for prov in PROVINCES:
        cached = CACHE / f"{prov}.json"
        if cached.exists():
            elements = json.loads(cached.read_text())
            print(f"{prov}: using saved results")
        else:
            print(f"{prov}: fetching (large provinces can take a few minutes)...", flush=True)
            for attempt in range(4):
                try:
                    elements = fetch(prov)
                    break
                except Exception as e:  # noqa: BLE001 - report and retry politely
                    print(f"{prov}: {e}; retrying in 30 seconds", file=sys.stderr, flush=True)
                    time.sleep(30)
            else:
                sys.exit(f"Could not fetch {prov} from Overpass. Run the script again later; finished provinces are saved.")
            cached.write_text(json.dumps(elements))
            time.sleep(5)  # be gentle with the public Overpass server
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
            flags = ""
            if tags.get("healthcare") == "pharmacy" or tags.get("pharmacy") == "yes" or key == "lawtons":
                flags += "p"
            street = " ".join(x for x in (tags.get("addr:housenumber"), tags.get("addr:street")) if x)
            stores.append([key, name, round(lat, 5), round(lng, 5), city, prov, tags.get("opening_hours", ""), flags,
                           street, f"{e['type']}/{e['id']}"])
        print(f"{prov}: {sum(1 for s in stores if s[5] == prov)} stores", flush=True)
    stores.sort(key=lambda s: (s[5], s[4], s[1]))
    out = {
        "generated": date.today().isoformat(),
        "approximate": False,
        "source": "OpenStreetMap contributors (ODbL), via the Overpass API.",
        "fields": ["banner", "name", "lat", "lng", "city", "province", "hours", "flags", "street", "osm"],
        "stores": tidy([[i + 1, *s] for i, s in enumerate(stores)]),
    }
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
    print(f"{len(stores)} stores -> {OUT}")


if __name__ == "__main__":
    main()

"""Find a photo for every town that has an Empire store (and every pilot city), from Wikipedia.

For each town it looks up the Wikipedia article ("Truro, Nova Scotia", then "Truro") and takes the article's
lead image, skipping flags, coats of arms, maps and logos. Author and licence come from Wikimedia Commons so
the site can credit each photo. Images are hotlinked from upload.wikimedia.org (not stored in the repo).

Writes frontend/public/data/city-photos.json:  { "Truro|NS": {url, page, file, artist, license, license_url} }
Usage: python scripts/fetch_city_photos.py        (needs en.wikipedia.org and commons.wikimedia.org)
"""
import html
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
STORES = ROOT / "frontend" / "public" / "data" / "empire-stores.json"
OUT = ROOT / "frontend" / "public" / "data" / "city-photos.json"
UA = "FamilyTablePrototype/1.0 (student hackathon prototype; city photo lookup)"
PROV = {"NS": "Nova Scotia", "NB": "New Brunswick", "PE": "Prince Edward Island", "NL": "Newfoundland and Labrador",
        "QC": "Quebec", "ON": "Ontario", "MB": "Manitoba", "SK": "Saskatchewan", "AB": "Alberta", "BC": "British Columbia",
        "YT": "Yukon", "NT": "Northwest Territories", "NU": "Nunavut"}
PILOT = [("Halifax", "NS"), ("Moncton", "NB"), ("Saint John", "NB"), ("Fredericton", "NB"), ("Sydney", "NS"),
         ("Charlottetown", "PE"), ("Truro", "NS"), ("New Glasgow", "NS"), ("Bathurst", "NB"), ("Amherst", "NS"), ("Summerside", "PE")]
SKIP = re.compile(r"flag|coat[_ ]of[_ ]arms|arms|map|locator|location|logo|seal|emblem|crest|wordmark|signature|\.svg$", re.I)


def get(url):
    for attempt in range(5):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except Exception as e:  # noqa: BLE001
            wait = 5 * (attempt + 1)
            print(f"  retry in {wait}s ({e})", file=sys.stderr)
            time.sleep(wait)
    raise SystemExit(f"Could not fetch {url[:120]}")


def wiki_images(titles):
    """title -> (resolved page title, image file name, thumbnail url) for up to 50 titles."""
    q = urllib.parse.urlencode({"action": "query", "format": "json", "redirects": 1, "prop": "pageimages",
                                "piprop": "thumbnail|name", "pithumbsize": 800, "titles": "|".join(titles)})
    d = get(f"https://en.wikipedia.org/w/api.php?{q}")["query"]
    back = {}
    for n in d.get("normalized", []):
        back[n["to"]] = back.get(n["from"], n["from"])
    for r in d.get("redirects", []):
        back[r["to"]] = back.get(r["from"], r["from"])
    out = {}
    for p in d.get("pages", {}).values():
        if "missing" in p or "pageimage" not in p or "thumbnail" not in p:
            continue
        asked = back.get(p["title"], p["title"])
        out[asked] = (p["title"], p["pageimage"], p["thumbnail"]["source"])
    return out


def commons_meta(files):
    q = urllib.parse.urlencode({"action": "query", "format": "json", "prop": "imageinfo", "iiprop": "extmetadata|url",
                                "titles": "|".join("File:" + f for f in files)})
    d = get(f"https://commons.wikimedia.org/w/api.php?{q}")["query"]
    out = {}
    for p in d.get("pages", {}).values():
        info = (p.get("imageinfo") or [{}])[0]
        m = info.get("extmetadata", {})
        clean = lambda k: html.unescape(re.sub(r"<[^>]+>", "", m.get(k, {}).get("value", ""))).strip()  # noqa: E731
        out[p["title"].removeprefix("File:").replace(" ", "_")] = {
            "artist": clean("Artist")[:80] or "Wikimedia Commons contributor",
            "license": clean("LicenseShortName") or "see source", "license_url": m.get("LicenseUrl", {}).get("value", ""),
            "page": info.get("descriptionurl", ""),
        }
    return out


def main():
    stores = json.loads(STORES.read_text())["stores"]
    towns = sorted({(s[5], s[6]) for s in stores if s[5]} | set(PILOT))
    print(f"{len(towns)} towns")
    found = {}
    pending = list(towns)
    for attempt_kind in ("full", "short"):
        titles = {}
        for city, prov in pending:
            t = f"{city}, {PROV.get(prov, prov)}" if attempt_kind == "full" else city
            titles[t] = (city, prov)
        names = list(titles)
        for i in range(0, len(names), 50):
            got = wiki_images(names[i:i + 50])
            for asked, (page, file, thumb) in got.items():
                if asked in titles and not SKIP.search(file):
                    found[titles[asked]] = {"page_title": page, "file": file, "url": thumb}
            time.sleep(1)
        pending = [tw for tw in pending if tw not in found]
        print(f"after {attempt_kind} titles: {len(found)} found, {len(pending)} without a photo")
    files = sorted({v["file"] for v in found.values()})
    meta = {}
    for i in range(0, len(files), 50):
        meta.update(commons_meta(files[i:i + 50]))
        time.sleep(1)
    out = {}
    for (city, prov), v in sorted(found.items()):
        m = meta.get(v["file"].replace(" ", "_"), {})
        out[f"{city}|{prov}"] = {
            "url": v["url"], "file": v["file"], "wiki": "https://en.wikipedia.org/wiki/" + urllib.parse.quote(v["page_title"].replace(" ", "_")),
            "page": m.get("page") or "https://commons.wikimedia.org/wiki/File:" + urllib.parse.quote(v["file"]),
            "artist": m.get("artist", "Wikimedia Commons contributor"), "license": m.get("license", "see source"),
            "license_url": m.get("license_url", ""),
        }
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=0))
    print(f"{len(out)} photos -> {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()

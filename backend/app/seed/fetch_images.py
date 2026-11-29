"""Import local copies of Wikimedia Commons images for recipes, products and cities.

Every file is saved under frontend/public/img/<kind>/<key>.jpg and its author, licence and
source page are written to frontend/public/img/credits.json (shown on the in-app Credits page;
most Commons licences require attribution).

Usage:  python -m app.seed.fetch_images [--only recipes|products|cities] [--force]
Needs network access to commons.wikimedia.org and upload.wikimedia.org.
"""
import argparse
import html
import io
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image

from .data import CITIES, PRODUCTS, RECIPES

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "frontend" / "public" / "img"
CREDITS = OUT / "credits.json"
UA = "FamilyTableDemo/0.1 (hackathon prototype; image import script)"
API = "https://commons.wikimedia.org/w/api.php"

RECIPE_QUERIES = {
    "sheet_pan_chicken": "roast chicken thighs",
    "chicken_quesadillas": "chicken quesadilla",
    "haddock_chowder": "seafood chowder bowl",
    "beef_broccoli": "beef and broccoli",
    "spaghetti_bolognese": "spaghetti bolognese",
    "pork_chops_apples": "pork chop dinner",
    "salmon_maple": "glazed salmon fillet",
    "chickpea_curry": "chana masala",
    "lentil_soup": "red lentil soup",
    "tofu_stirfry": "tofu stir fry",
    "turkey_tacos": "tacos ground meat",
    "burrito_bowls": "burrito bowl",
    "pei_mussels": "steamed mussels",
    "shrimp_penne": "shrimp pasta",
    "creamy_chicken_pasta": "chicken broccoli pasta",
    "butter_chicken": "butter chicken",
    "shawarma_bowls": "chicken shawarma plate",
    "roast_chicken": "roast chicken",
    "beef_stew": "beef stew",
    "sausage_penne": "sausage peppers pasta",
    "pierogi_skillet": "pierogi fried onions",
    "veggie_pizza": "vegetable pizza",
    "burgers_fries": "cheeseburger fries",
    "fish_tacos": "fish tacos",
    "salmon_quinoa": "salmon quinoa salad",
    "frittata": "frittata",
    "bean_burritos": "bean burrito",
    "peanut_noodles": "peanut noodles",
    "pesto_chicken_pasta": "pesto pasta",
    "chickpea_bowls": "chickpea salad",
    "egg_fried_rice": "egg fried rice",
    "scallops_fiddleheads": "seared scallops",
    "honey_garlic_pork": "pork tenderloin sliced",
    "squash_soup": "butternut squash soup",
    "rice_noodle_bowls": "vermicelli bowl",
    "stuffed_peppers": "stuffed peppers",
    "cauliflower_dal": "dal curry",
    "shepherds_pie": "shepherd's pie",
}

PRODUCT_QUERIES = {
    "potatoes": "russet potatoes", "yellow_potatoes": "yellow potatoes", "sweet_potatoes": "sweet potatoes",
    "carrots": "carrots bunch", "onions": "yellow onions", "red_onion": "red onions", "garlic": "garlic bulbs",
    "ginger": "ginger root", "broccoli": "broccoli", "cauliflower": "cauliflower", "peppers": "bell peppers",
    "spinach": "baby spinach", "romaine": "romaine lettuce", "cabbage": "green cabbage",
    "tomatoes": "tomatoes on the vine", "cucumber": "cucumber", "zucchini": "zucchini",
    "mushrooms": "white mushrooms", "green_beans": "green beans", "squash": "butternut squash",
    "avocado": "avocado", "apples": "honeycrisp apples", "lemons": "lemons", "limes": "limes",
    "cilantro": "cilantro", "green_onion": "scallions", "chicken_thighs": "chicken thighs raw",
    "chicken_breast": "chicken breast raw", "halal_chicken": "chicken breast fillet",
    "whole_chicken": "whole raw chicken", "ground_beef": "ground beef", "ground_turkey": "ground turkey",
    "stewing_beef": "beef cubes stew meat", "sirloin": "sirloin steak", "pork_chops": "pork chops raw",
    "pork_tenderloin": "pork tenderloin", "bacon": "bacon strips", "sausages": "italian sausage",
    "haddock": "haddock fillet", "salmon": "salmon fillet", "shrimp": "cooked shrimp",
    "mussels": "blue mussels", "scallops": "scallops", "tofu": "firm tofu", "chickpeas": "chickpeas",
    "black_beans": "black beans", "lentils": "red lentils", "eggs": "brown eggs", "milk": "glass of milk",
    "oat_milk": "oat milk", "butter": "butter block", "cheddar": "cheddar cheese",
    "mozzarella": "shredded mozzarella", "parmesan": "parmesan cheese", "feta": "feta cheese",
    "sour_cream": "sour cream", "greek_yogurt": "greek yogurt", "cream": "whipping cream",
    "bread_ww": "whole wheat bread", "gf_bread": "white sandwich bread", "tortillas": "flour tortillas",
    "corn_tortillas": "corn tortillas", "burger_buns": "sesame buns", "naan": "naan bread",
    "pizza_dough": "pizza dough", "spaghetti": "dry spaghetti", "penne": "penne pasta",
    "gf_pasta": "brown rice pasta", "rice": "white rice", "brown_rice": "brown rice", "quinoa": "quinoa",
    "rice_noodles": "rice noodles", "marinara": "marinara sauce", "crushed_tomatoes": "crushed tomatoes",
    "coconut_milk": "coconut milk", "chicken_broth": "chicken broth", "veg_broth": "vegetable broth",
    "soy_sauce": "soy sauce", "tamari": "tamari", "coconut_aminos": "coconut aminos",
    "peanut_butter": "peanut butter", "sunflower_butter": "sunflower seed butter",
    "sesame_oil": "sesame oil", "curry_paste": "red curry paste", "taco_seasoning": "taco seasoning",
    "maple_syrup": "maple syrup", "honey": "honey jar", "flour": "all-purpose flour",
    "salsa": "salsa", "pesto": "basil pesto", "mustard": "dijon mustard", "frozen_peas": "green peas",
    "frozen_corn": "corn kernels", "stir_fry_veg": "stir fry vegetables", "frozen_fries": "french fries",
    "pierogies": "pierogi", "fiddleheads": "fiddleheads", "blueberries": "wild blueberries",
}

CITY_QUERIES = {
    "Halifax": "Halifax waterfront Nova Scotia",
    "Moncton": "Moncton Main Street downtown",
    "Saint John": "Saint John New Brunswick uptown",
    "Fredericton": "Fredericton New Brunswick",
    "Sydney (Cape Breton)": "Sydney Nova Scotia waterfront",
    "Charlottetown": "Charlottetown Prince Edward Island",
    "Truro": "Truro Nova Scotia",
    "New Glasgow": "New Glasgow Nova Scotia",
    "Bathurst": "Bathurst New Brunswick",
    "Amherst": "Amherst Nova Scotia",
    "Summerside": "Summerside Prince Edward Island",
    "_hero": "Halifax harbour skyline",
    "_market": "farmers market vegetables stall",
}


def slug(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", s.lower()).strip("_")


def _fetch(url: str, timeout: int, tries: int = 10) -> bytes:
    """GET with polite retries: honours Wikimedia's retry-after on 429 (shared cloud IPs get throttled)."""
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code == 429 and i < tries - 1:
                wait = int(e.headers.get("retry-after", "20") or 20) + 2 + i * 3
                time.sleep(wait)
                continue
            raise
    raise RuntimeError("unreachable")


def get_json(url: str) -> dict:
    return json.loads(_fetch(url, 30))


def get_bytes(url: str) -> bytes:
    return _fetch(url, 60)


def strip_html(s: str) -> str:
    return html.unescape(re.sub(r"<[^>]+>", "", s or "")).strip()


def search(query: str) -> list[dict]:
    params = {
        "action": "query", "format": "json", "generator": "search", "gsrnamespace": 6,
        "gsrsearch": f"{query} filetype:bitmap", "gsrlimit": 12, "prop": "imageinfo",
        "iiprop": "url|extmetadata|mime|size", "iiurlwidth": 960,
    }
    data = get_json(API + "?" + urllib.parse.urlencode(params))
    pages = sorted(data.get("query", {}).get("pages", {}).values(), key=lambda p: p.get("index", 99))
    out = []
    for p in pages:
        ii = (p.get("imageinfo") or [{}])[0]
        if ii.get("mime") not in ("image/jpeg", "image/png"):
            continue
        w, h = ii.get("width", 0), ii.get("height", 0)
        if w < 500 or h < 300 or w < h * 0.9 or w > h * 2.0:  # landscape, not a panorama, decent size
            continue
        meta = ii.get("extmetadata", {})
        thumb = (ii.get("thumburl") or "").replace("://thumb.wikimedia.org/", "://upload.wikimedia.org/")
        thumb = thumb.split("?")[0]
        out.append({
            "title": p["title"],
            "thumb": thumb,
            "page": ii.get("descriptionurl"),
            "artist": strip_html(meta.get("Artist", {}).get("value", "")) or "Unknown",
            "license": strip_html(meta.get("LicenseShortName", {}).get("value", "")),
            "license_url": meta.get("LicenseUrl", {}).get("value", ""),
        })
    return out


def save(img_bytes: bytes, dest: Path, width: int) -> None:
    im = Image.open(io.BytesIO(img_bytes)).convert("RGB")
    if im.width > width:
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    # centre-crop to 4:3 so cards line up
    target_h = round(im.width * 3 / 4)
    if im.height > target_h:
        top = (im.height - target_h) // 2
        im = im.crop((0, top, im.width, top + target_h))
    dest.parent.mkdir(parents=True, exist_ok=True)
    im.save(dest, "JPEG", quality=78, optimize=True, progressive=True)


def run(kind: str, items: dict[str, str], width: int, credits: dict, force: bool) -> None:
    for key, query in items.items():
        k = slug(key)
        dest = OUT / kind / f"{k}.jpg"
        cid = f"{kind}/{k}"
        if dest.exists() and cid in credits and not force:
            continue
        try:
            results = search(query)
            time.sleep(2.0)
            if not results:
                print(f"  skip {cid}: no usable result for '{query}'", flush=True)
                continue
            r = results[0]
            save(get_bytes(r["thumb"]), dest, width)
            credits[cid] = {k2: r[k2] for k2 in ("title", "page", "artist", "license", "license_url")}
            CREDITS.write_text(json.dumps(credits, indent=1, ensure_ascii=False))
            print(f"  ok   {cid}  <- {r['title']} ({r['license']})", flush=True)
            time.sleep(3.0)
        except Exception as e:  # keep going; a missing image falls back to an emoji tile
            print(f"  fail {cid}: {e}", flush=True)
            time.sleep(3)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", choices=["recipes", "products", "cities"])
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--keys", help="comma-separated keys to (re)fetch, e.g. Halifax,_hero,pork_chops_apples")
    a = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    credits = json.loads(CREDITS.read_text()) if CREDITS.exists() else {}
    assert set(RECIPE_QUERIES) == {r[0] for r in RECIPES}, "recipe query map out of sync"
    assert set(PRODUCT_QUERIES) == {p[0] for p in PRODUCTS}, "product query map out of sync"
    assert {c[0] for c in CITIES} <= set(CITY_QUERIES), "city query map out of sync"
    jobs = [("cities", CITY_QUERIES, 1280), ("recipes", RECIPE_QUERIES, 800), ("products", PRODUCT_QUERIES, 400)]
    for kind, items, width in jobs:
        if a.only and a.only != kind:
            continue
        print(f"== {kind}", flush=True)
        if a.keys:
            wanted = {k.strip() for k in a.keys.split(",")}
            items = {k: v for k, v in items.items() if k in wanted}
            if not items:
                continue
        run(kind, items, width, credits, a.force or bool(a.keys))
    print(f"done: {len(credits)} images credited", flush=True)


if __name__ == "__main__":
    sys.exit(main())

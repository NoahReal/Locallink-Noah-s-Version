"""Pick an Unsplash photo for every recipe via the official Unsplash API.

Follows the Unsplash API guidelines:
  * images are hotlinked (we store the returned images.unsplash.com URL, never re-host the file)
  * the photo's download_location endpoint is called once when we choose it
  * attribution "Photo by <name> on Unsplash" links back to the photographer and Unsplash

Auth: in the cloud session the access key is injected by the network proxy (saved as a network secret for
api.unsplash.com). Locally, set UNSPLASH_ACCESS_KEY.

Usage (from /backend):
  python -m app.seed.fetch_unsplash                 # fill recipes that have no photo yet
  python -m app.seed.fetch_unsplash --only salmon_maple,pei_mussels --pick 2   # use the 2nd result instead
  python -m app.seed.fetch_unsplash --sheet out.jpg # also write a contact sheet of the picks for review
Demo apps get 50 requests/hour, so the script paces itself and can be re-run to resume.
"""
import argparse
import io
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

from .data import RECIPES

ROOT = Path(__file__).resolve().parents[3]
CREDITS = ROOT / "frontend" / "public" / "img" / "credits.json"
API = "https://api.unsplash.com"
UTM = "utm_source=family_table_prototype&utm_medium=referral"

QUERIES = {
    "sheet_pan_chicken": "sheet pan roasted chicken vegetables", "chicken_quesadillas": "chicken quesadilla",
    "haddock_chowder": "seafood chowder", "beef_broccoli": "beef broccoli stir fry", "spaghetti_bolognese": "spaghetti bolognese",
    "pork_chops_apples": "pork chops apples", "salmon_maple": "glazed salmon fillet", "chickpea_curry": "chickpea curry",
    "lentil_soup": "red lentil soup", "tofu_stirfry": "tofu stir fry", "turkey_tacos": "tacos", "burrito_bowls": "burrito bowl",
    "pei_mussels": "steamed mussels", "shrimp_penne": "shrimp pasta", "creamy_chicken_pasta": "creamy chicken pasta",
    "butter_chicken": "butter chicken", "shawarma_bowls": "chicken shawarma bowl", "roast_chicken": "roast chicken dinner",
    "beef_stew": "beef stew", "sausage_penne": "sausage pasta", "pierogi_skillet": "pierogi", "veggie_pizza": "vegetable pizza",
    "burgers_fries": "burger and fries", "fish_tacos": "fish tacos", "salmon_quinoa": "salmon quinoa bowl",
    "frittata": "frittata", "bean_burritos": "burrito", "peanut_noodles": "peanut noodles", "pesto_chicken_pasta": "pesto pasta",
    "chickpea_bowls": "chickpea salad bowl", "egg_fried_rice": "egg fried rice", "scallops_fiddleheads": "seared scallops",
    "honey_garlic_pork": "pork tenderloin", "squash_soup": "butternut squash soup", "rice_noodle_bowls": "vermicelli noodle bowl",
    "stuffed_peppers": "stuffed peppers", "cauliflower_dal": "dal", "shepherds_pie": "shepherd's pie",
}


def call(path: str, params: dict | None = None) -> dict:
    url = API + path + ("?" + urllib.parse.urlencode(params) if params else "")
    headers = {"Accept-Version": "v1", "User-Agent": "FamilyTablePrototype/0.1"}
    key = os.getenv("UNSPLASH_ACCESS_KEY")
    if key:
        headers["Authorization"] = f"Client-ID {key}"
    for attempt in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=30) as r:
                remaining = r.headers.get("X-Ratelimit-Remaining")
                data = json.load(r)
                if remaining is not None and int(remaining) < 2:
                    print("  rate limit nearly used: pausing 61 minutes", flush=True)
                    time.sleep(61 * 60)
                return data
        except urllib.error.HTTPError as e:
            if e.code == 401:
                sys.exit("Unsplash rejected the request (401). Add the access key (see DEPLOY.md, 'Photos').")
            if e.code == 403 and attempt < 2:  # hourly limit reached
                print("  hourly limit reached: waiting 61 minutes", flush=True)
                time.sleep(61 * 60)
                continue
            raise
    raise RuntimeError("unreachable")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", help="comma-separated recipe keys")
    ap.add_argument("--pick", type=int, default=1, help="which search result to use (1 = first)")
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--sheet", help="write a contact sheet JPEG of the chosen photos (needs Pillow)")
    a = ap.parse_args()
    assert set(QUERIES) == {r[0] for r in RECIPES}, "query map out of sync with recipes"
    credits = json.loads(CREDITS.read_text()) if CREDITS.exists() else {}
    keys = [k.strip() for k in a.only.split(",")] if a.only else list(QUERIES)
    for key in keys:
        cid = f"recipes/{key}"
        if cid in credits and not (a.force or a.only):
            continue
        res = call("/search/photos", {"query": QUERIES[key], "orientation": "landscape", "content_filter": "high",
                                      "per_page": max(3, a.pick), "order_by": "relevant"})
        photos = [p for p in res.get("results", []) if not p.get("premium") and not p.get("plus")]
        if len(photos) < a.pick:
            print(f"  skip {cid}: no result", flush=True)
            continue
        p = photos[a.pick - 1]
        call(urllib.parse.urlparse(p["links"]["download_location"]).path,
             dict(urllib.parse.parse_qsl(urllib.parse.urlparse(p["links"]["download_location"]).query)))
        credits[cid] = {
            "title": p.get("alt_description") or QUERIES[key],
            "url": p["urls"]["raw"] + "&w=1200&q=80&fm=jpg&fit=crop&crop=entropy",
            "thumb": p["urls"]["small"],
            "page": f"{p['links']['html']}?{UTM}",
            "artist": p["user"]["name"],
            "artist_url": f"{p['user']['links']['html']}?{UTM}",
            "license": "Unsplash License",
            "license_url": f"https://unsplash.com/license?{UTM}",
            "source": "Unsplash",
            "source_url": f"https://unsplash.com/?{UTM}",
        }
        CREDITS.write_text(json.dumps(credits, indent=1, ensure_ascii=False))
        print(f"  ok   {cid}  <- {credits[cid]['title']} by {credits[cid]['artist']}", flush=True)
        time.sleep(1)

    if a.sheet:
        from PIL import Image, ImageDraw
        picks = [(k, v) for k, v in credits.items() if v.get("source") == "Unsplash"]
        W, H, cols = 260, 175, 6
        sheet = Image.new("RGB", (cols * W, ((len(picks) + cols - 1) // cols) * (H + 16)), "white")
        d = ImageDraw.Draw(sheet)
        for i, (k, v) in enumerate(picks):
            with urllib.request.urlopen(v["thumb"], timeout=30) as r:
                im = Image.open(io.BytesIO(r.read())).convert("RGB")
            im.thumbnail((W, H))
            x, y = (i % cols) * W, (i // cols) * (H + 16)
            sheet.paste(im, (x, y))
            d.text((x + 3, y + H + 1), k.split("/")[1], fill="black")
        sheet.save(a.sheet)
        print(f"contact sheet: {a.sheet}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

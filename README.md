# Family Table (working name)

A hackathon prototype for the Sobeys family (Challenge 2: *Reinvent the Grocery Shopping Experience*).
It plans a family's week (dinners, plus breakfasts, lunches and snacks if they want them) from **local store deals**
and a **10-question household profile**: budget, allergies, diets, tastes, cook time, pantry, store and priorities.
It turns the plan into one aisle-sorted shopping list and a Voilà cart preview. Inspired by the idea behind
LocalLink's personalised trip planner, with its own design.

> All stores, prices, deals and households are **synthetic** and labelled "(Demo)". Store locations are approximate.

**Live demo target:** https://atlanticgroceryproject.food (see [DEPLOY.md](DEPLOY.md))
**Design & research:** [BLUEPRINT.md](BLUEPRINT.md)

## What's in it

| Role | What they can do |
|---|---|
| **Shopper** | 10-question setup → personalised weekly plan with a reason for every pick → lock/swap dinners, thumbs up/down → breakfasts, lunches and snacks inside the same budget → budgeting page by meal → aisle-sorted list with safe swaps and "shelf empty" reports → Voilà cart preview → deals feed → "What can I make tonight?" from markdowns → "Ask Family Table" assistant → store map · English/French |
| **Store teammate** | Restock Pulse (anonymous empty-shelf signals ranked by priority) · planned demand vs. stock, with a capped "help move this" lever · post Enjoy Tonight markdowns |
| **Head office admin** | KPI dashboard (k-anonymised) · deals CRUD + flyer CSV import · allergen/diet verification queue · product catalogue · recipe library · rotate the flyer week |

**Footprint:** Halifax first, plus every Maritime metro: Moncton, Saint John, Fredericton, Sydney, Charlottetown, Truro,
New Glasgow, Bathurst, Amherst and Summerside (24 demo stores). Maps use OpenStreetMap.

**Responsible design:** allergen decisions use only human-verified product tags (unreviewed products are excluded for
allergic households); the store's inventory objective is capped so it never outweighs shopper savings; admin analytics
hide groups under 10 households; the AI summary (Claude) only rewrites facts the deterministic planner produced and
never decides prices or safety.

## Demo accounts

| Persona | Email | Password |
|---|---|---|
| Priya: family of 4, Halifax, peanut allergy | `priya@demo.ca` | `demo1234` |
| Doug & Marie: retirees, Amherst, large text | `doug@demo.ca` | `demo1234` |
| Sam: student, Moncton, vegetarian | `sam@demo.ca` | `demo1234` |
| New shopper (runs the 10-question setup) | `new@demo.ca` | `demo1234` |
| Jordan: teammate, Sobeys Spring Garden | `jordan@demo.ca` | `team1234` |
| Admin: head office | `admin@demo.ca` | `admin1234` |

The sign-in page has one-tap buttons for each.

## Run it locally

Backend (Python 3.11+):

```bash
cd backend && python -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt
```

```bash
uvicorn app.main:app --reload --port 8001
```

The database seeds itself on first start. Reseed any time with `python -m app.seed.seed`.

Frontend (Node 20+), in a second terminal:

```bash
cd frontend && npm install && npm run dev
```

Open http://localhost:5174. The dev server proxies `/api` to the backend on port 8001, so it can run next to other projects that use 5173 and 8000.

Optional AI: set `ANTHROPIC_API_KEY` before starting the backend to have Claude write the weekly note and answer open
questions in the assistant. Without it, template text is used and the assistant still handles all the common requests.

## Tests and checks

```bash
cd backend && python -m pytest -q
```

```bash
python scripts/check_no_emoji.py
```

## Images

Dishes are drawn in code as flat-lay illustrations (`frontend/src/components/dishart.jsx`): one top-down view, food
clipped inside its plate, bowl, board or pan, toppings spread with a seeded spacing algorithm, soft shadows and
tone-on-tone outlines. Each recipe's vessel and contents come from a short spec in `dishes.js` (new recipes in
`backend/app/seed/recipes_extra.py`; regenerate their specs with `python scripts/build_dish_art.py`).
Ingredient icons and city postcards live in `illustrations.jsx`. City cards use Wikimedia Commons photos where one
has been imported (credited in `frontend/public/img/credits.json`). To refresh them:

```bash
cd backend && python -m app.seed.fetch_images --only cities
```

## Motion

Page changes use the browser's View Transitions API (direction-aware slides, and a recipe's picture travels between
the list and the recipe page); everything else uses the Motion library (`motion/react`) or CSS. All of it switches off
for people who turn on "reduce motion".

## Store locator data

The Stores page maps every Empire banner (Sobeys, Foodland, Safeway, IGA, FreshCo, Thrifty Foods, Farm Boy, Longo's,
Marché Tradition, Lawtons Drugs, Needs) from `frontend/public/data/empire-stores.json`. The committed file is an
**approximate** directory: real towns and rough per-province banner counts, with positions placed near town centres
(`python scripts/build_store_directory.py`). To swap in exact locations from OpenStreetMap, run this from a machine
that can reach overpass-api.de (the page then credits OpenStreetMap and drops the "approximate" notes):

```bash
python scripts/fetch_empire_stores_osm.py
```

The 24 pilot stores (with deals) still come from the API and show as "FT" pins.

## Browser smoke test

With the backend running (it also serves the built frontend), run:

```bash
cd frontend && npm run build && BASE_URL=http://localhost:8000 node e2e/smoke.mjs
```

## Stack

FastAPI · SQLModel/SQLite · PyJWT · Anthropic Python SDK on the backend; React 19 · Vite · Tailwind CSS 4 · React Router ·
Leaflet + OpenStreetMap · Recharts · Lucide icons on the frontend.

## Renaming

The name is a placeholder. Change `APP_NAME` in `backend/app/config.py` (or the `APP_NAME` env var) and in `frontend/src/config.js`.

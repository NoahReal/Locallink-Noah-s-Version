# Family Table (working name)

A hackathon prototype for the Sobeys family (Challenge 2: *Reinvent the Grocery Shopping Experience*).
It builds a week of family dinners from **local store deals** and a **10-question household profile**:
budget, allergies, diets, tastes, cook time, pantry, store and priorities. It turns the plan into one
aisle-sorted shopping list. Built in the style of LocalLink's personalised trip planner.

> All stores, prices, deals and households are **synthetic** and labelled "(Demo)". Store locations are approximate.

**Live demo target:** https://atlanticgroceryproject.food (see [DEPLOY.md](DEPLOY.md))
**Design & research:** [BLUEPRINT.md](BLUEPRINT.md)

## What's in it

| Role | What they can do |
|---|---|
| **Shopper** | 10-question setup → personalised weekly plan with a reason for every pick → lock/swap dinners → aisle-sorted list with safe swaps and "shelf empty" reports → deals feed → "What can I make tonight?" from markdowns → store map |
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

Optional AI summary: set `ANTHROPIC_API_KEY` before starting the backend. Without it, a template summary is used.

## Tests and checks

```bash
cd backend && python -m pytest -q
```

```bash
python scripts/check_no_emoji.py
```

## Images

Photos are local copies of Wikimedia Commons images with attribution in `frontend/public/img/credits.json`
(shown on the in-app Credits page). To import or refresh them:

```bash
cd backend && python -m app.seed.fetch_images
```

Anything not yet imported falls back to a clean icon tile.

## Stack

FastAPI · SQLModel/SQLite · PyJWT · Anthropic Python SDK on the backend; React 19 · Vite · Tailwind CSS 4 · React Router ·
Leaflet + OpenStreetMap · Recharts · Lucide icons on the frontend.

## Renaming

The name is a placeholder. Change `APP_NAME` in `backend/app/config.py` (or the `APP_NAME` env var) and in `frontend/src/config.js`.

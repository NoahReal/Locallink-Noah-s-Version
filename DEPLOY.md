# Deploying to atlanticgroceryproject.food

## Railway (current host)

Railway builds the root `Dockerfile` (pinned in `railway.json`) on every push to `main`:

1. **Node stage:** `npm ci` and `npm run build` in `frontend/` produce `frontend/dist`.
2. **Python stage:** `pip install -r backend/requirements.txt`; the built site is copied to `/app/frontend/dist`.
3. **Start:** `uvicorn app.main:app` on Railway's `$PORT`. FastAPI serves the site at `/` (with deep links like
   `/plan` falling back to `index.html`), the API at `/api/*`, and the API docs at `/docs` and `/openapi.json`.
   Railway's health check calls `/api/health`.

Set these service variables in Railway: `JWT_SECRET` (any long random string), `COOKIE_SECURE=1` and
`DEMO_RESET_HOURS=24`. `ANTHROPIC_API_KEY` is optional. To keep data between deploys, attach a volume
mounted at `/data`. Without one, the demo data rebuilds itself on each deploy, which is fine for a demo.
To use the custom domain, open Railway's **Settings → Networking → Custom Domain** and add the DNS record it shows.

The Render steps below still work if you ever switch hosts.

The app ships as **one Docker container**: FastAPI serves both the API and the built React site. SQLite lives on a
small persistent disk. Recommended host: **Render** (Docker support, persistent disks, free automatic HTTPS for
custom domains). `render.yaml` in the repo root describes the whole service.

Estimated cost: Render Starter web service (about US$7/month) plus a 1 GB disk (about US$0.25/month). Check Render's
pricing page for current rates.

## 1. Create the service (about 10 minutes)

1. Sign in at render.com with GitHub and allow access to `NoahReal/Locallink-Noah-s-Version`.
2. **New → Blueprint** → pick the repo and branch. Render reads `render.yaml` and proposes the `atlantic-grocery-project` web service.
3. When asked for `ANTHROPIC_API_KEY`, paste a key from console.anthropic.com to turn on the AI "week at a glance"
   summary. You can leave it empty; the site then uses the built-in template summary.
4. Click **Apply**. The first build takes a few minutes. When it's live, open the `…onrender.com` URL and sign in with a demo account.

Environment set by the blueprint:

| Variable | Value | Why |
|---|---|---|
| `JWT_SECRET` | generated | signs session cookies |
| `COOKIE_SECURE` | `1` | cookies only over HTTPS |
| `DEMO_RESET_HOURS` | `24` | rebuilds the synthetic data daily, so visitors' edits don't pile up |
| `ANTHROPIC_API_KEY` | your key (optional) | AI plan summary |
| `DB_PATH` | `/data/demo.db` (set in Dockerfile) | lives on the persistent disk |

## 2. Point the domain at it

In Render: service → **Settings → Custom Domains → Add** `atlanticgroceryproject.food`, then add `www.atlanticgroceryproject.food`.
Render then shows the exact DNS records to create. They are normally:

| Type | Host | Value |
|---|---|---|
| `A` | `@` | the IP address Render shows for apex domains |
| `CNAME` | `www` | `atlantic-grocery-project.onrender.com` (your service's onrender.com hostname) |

At your registrar (the "set up the DNS for your domain" link on the order page):

1. Open **Domain List → Manage → Advanced DNS** (or the equivalent DNS screen).
2. Delete any default parking records for `@` and `www`. These are usually a URL-redirect record and a CNAME to a parking page.
3. Add the two records above. Use the lowest TTL available (automatic or 5 minutes).
4. Back in Render, click **Verify** on each domain. Render issues the HTTPS certificate automatically. It's usually
   live within an hour, though DNS can take longer to spread.

## 3. Before sharing the link

- [ ] Open https://atlanticgroceryproject.food in a private window. The landing page and store map load, and the padlock shows.
- [ ] Sign in as Priya and open My week, Shopping list, Deals and Tonight.
- [ ] Sign in as `new@demo.ca` and complete the 10 questions to see the reveal.
- [ ] Sign in as Jordan (teammate) and Admin and click through each tab.
- [ ] Toggle light/dark and larger text. Check on a phone.
- [ ] If the AI key is set, the summary card on My week says "AI summary".

## Photos (Unsplash)

Dish photos come from Unsplash through its official API. They're hotlinked and credited as the Unsplash guidelines require.

1. Create a free developer account at unsplash.com/developers, then **New Application**, and copy the **Access Key**.
2. In the cloud session's environment settings, open **Network secrets** and add a secret for host `api.unsplash.com`:
   header `Authorization`, value `Client-ID <your access key>`. Never paste the key into chat.
   To run it on your own computer instead, set `UNSPLASH_ACCESS_KEY` before running the script.
3. Run `cd backend && python -m app.seed.fetch_unsplash --sheet /tmp/picks.jpg`, review the contact sheet, and
   re-pick any weak photo with `--only <recipe_key> --pick 2`. Commit `frontend/public/img/credits.json`.

New Unsplash apps are limited to 50 requests an hour. The script paces itself and can be re-run to resume.

## Updating

Push to the deployed branch and Render rebuilds automatically. To reset the demo data immediately, use
**Manual Deploy → Clear build cache & deploy**, or temporarily set `DEMO_RESET_HOURS` to a small number.

## Notes for a public demo

- All data is synthetic, and every store is labelled "(Demo)". The footer says it's a prototype for Sobeys Inc.
- Demo passwords are public by design. The daily reset limits what visitors can break.
- Map tiles come from openstreetmap.org, which is fine for demo traffic under OSM's tile policy. For a real pilot, switch
  `OSM_URL` in `frontend/src/components/MapView.jsx` to a hosted tile provider.
- Don't use Sobeys logos or trademarks on the public site without permission. The site uses a text wordmark only.

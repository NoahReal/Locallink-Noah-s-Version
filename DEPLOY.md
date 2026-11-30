# Deploying to atlanticgroceryproject.food

## Railway (current host)

Railway builds the root `Dockerfile` (pinned in `railway.json`) on every push to `main`:

1. **Node stage:** `npm ci` and `npm run build` in `frontend/` produce `frontend/dist`.
2. **Python stage:** `pip install -r backend/requirements.txt`; the built site is copied to `/app/frontend/dist`.
3. **Start:** `python -m app.serve`, which runs uvicorn on Railway's `$PORT` (read in Python, since Railway starts
   commands without a shell). FastAPI serves the site at `/` (with deep links like
   `/plan` falling back to `index.html`), the API at `/api/*`, and the API docs at `/docs` and `/openapi.json`.
   Railway's health check calls `/api/health`.

Set these service variables in Railway: `JWT_SECRET` (any long random string), `COOKIE_SECURE=1` and
`DEMO_RESET_HOURS=24`. `ANTHROPIC_API_KEY` is optional. To keep data between deploys, attach a volume
mounted at `/data`. Without one, the demo data rebuilds itself on each deploy, which is fine for a demo.
To use the custom domain, open Railway's **Settings → Networking → Custom Domain** and add the DNS record it shows.

## Before sharing the link

- [ ] Open https://atlanticgroceryproject.food in a private window. The landing page and store map load, and the padlock shows.
- [ ] Sign in as Priya and open My week, Shopping list, Deals and Tonight.
- [ ] Sign in as `new@demo.ca` and complete the 10 questions to see the reveal.
- [ ] Sign in as Jordan (teammate) and Admin and click through each tab.
- [ ] Toggle light/dark and larger text. Check on a phone.
- [ ] Switch EN/FR in the top bar and check the shopper pages read in French.
- [ ] Open "Ask Family Table" and try "Swap Thursday" and "Am I under budget?".
- [ ] If the AI key is set, the note on My week says "Written by AI".

## Updating

Push to `main` and Railway rebuilds automatically (if it doesn't, check that the Railway GitHub app can see the repo,
or press **Deploy** on the service). To reset the demo data now rather than at the next daily reset, redeploy or
temporarily set `DEMO_RESET_HOURS` to a small number.

## Continuous integration

`.github/workflows/ci.yml` runs on every push and pull request: the backend tests (`pytest`), a check that no emoji
slipped into the site, the frontend build, and a browser smoke test (`frontend/e2e/smoke.mjs`) that drives the real
app in Chromium as a guest, in English and French, at desktop and phone width.

## Notes for a public demo

- All data is synthetic, and every store is labelled "(Demo)". The footer says it's a prototype for Sobeys Inc.
- Demo passwords are public by design. The daily reset limits what visitors can break.
- Map tiles come from openstreetmap.org, which is fine for demo traffic under OSM's tile policy. For a real pilot, switch
  `OSM_URL` in `frontend/src/components/MapView.jsx` to a hosted tile provider.
- Don't use Sobeys logos or trademarks on the public site without permission. The site uses a text wordmark only.

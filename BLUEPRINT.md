# Sobeys Family Meal Architect: Prototype Blueprint

> Working name: **"Sobeys Family Table"**. It is a budget-aware meal planner that builds a week of family meals from local store deals and fits them to a household profile.
> Built for **Hackathon Challenge 2: Reinvent the Grocery Shopping Experience**. It extends *Idea 1 (Flyer-Synced Family Meal Architect)* and pulls in parts of Ideas 2, 3, 4 and 6 from the team notes.
> Status: blueprint only (no code yet). All store, product, price and customer data in the demo is **synthetic**.


> **Decisions since the first draft (Nov 29):**
> - **LocalLink reference:** we worked from screenshots of locallinkcanada.com and borrowed its patterns, not its look one-for-one. We took the dark slate and teal theme with an orange call to action, the pill nav with accessibility and theme toggles, the hero with a tab switcher and search, the **10-step questionnaire** with a progress track and a "so far" sidebar plus a "personality" label, the big-number budget step with five tiers, the map reveal ("your week is ready"), and the day-tab plan view with "For you" reasons and a stats sidebar.
> - **10 questions:** table, budget, shopping style, allergies, diets, tastes, kitchen time, week & pantry, store, priorities.
> - **Optimise for the store too:** inventory and overstock feed a *capped* "store objective" in the planner, and teammates can flag items to help move.
> - **Three roles:** shopper, **store teammate** (Restock Pulse, planned demand, markdowns) and head-office admin.
> - **Footprint:** Halifax first, plus every Maritime metro and Summerside and Amherst (11 cities, 24 demo stores), on OpenStreetMap.
> - **AI summary:** Claude writes the "week at a glance" from plan facts only, with a template fallback.
> - **Web-only demo**, no emoji anywhere on the site, subtle motion, and hand-drawn SVG illustrations for every dish and ingredient (city photos from Wikimedia Commons, credited).
> - **Whole week, one budget:** dinners plus optional breakfasts, lunches and snacks, with the budget split by meal type (dinner 55%, lunch 22%, breakfast 15%, snacks 8%, rebalanced over the meals a household actually plans).
> - **Learns from feedback:** thumbs up, thumbs down and "never again" on any recipe shape future plans.
> - **Ask Family Table:** an in-app assistant that answers from the plan (budget, allergies, deals, any day) and can swap a dinner or add meals. Common requests are handled deterministically; Claude only answers open questions from household facts and never makes allergy rulings.
> - **English and French**, a Voilà cart preview, dark mode, phone layout and a WCAG AA contrast pass.
> - **Hosting:** https://atlanticgroceryproject.food (see DEPLOY.md).

---

## 1. The one-paragraph pitch

Families plan dinners in one place (recipes, apps, habit) and shop in another (flyers, Scene+ offers, the shelf). The two rarely meet. That gap leads to blown budgets, food waste and "we're missing one ingredient" trips. **Family Table** reads this week's local deals (flyer prices, Scene+ offers, "Enjoy Tonight" markdowns, local/Canadian products) and the household's profile (size, budget, allergies, diets, cooking time, dislikes). It then builds a 5–7 dinner plan that reuses ingredients across meals, stays under budget, and turns into a shopping list sorted by aisle. A store-side **admin console** lets teammates manage deals and markdowns, approve allergen rules, and see what is driving baskets.

**Measurable outcome we're improving (pick one for the pitch):** *the average weekly grocery spend of a family of four, at the same or better meal coverage*. Secondary metrics: perishable sell-through on marked-down items, and basket size on flyer anchors.

---

## 2. What the notes already decided (condensed from `Sobeys_Notes.pdf`)

| From the notes | How the blueprint uses it |
|---|---|
| Sobeys = "a family nurturing other families"; quality, value, service | Tone of voice, "household" framing instead of "user" |
| Values: People-Powered, Customer-Driven, **Community-Engaged**, Results-Oriented | Local/Canadian badges, markdown rescue, admin impact dashboard |
| Hackathon objective 3: privacy, safety, accessibility, fairness, human oversight | Section 11 (responsible design), allergen rules are **human-verified** |
| Challenge 2 prototype idea: "a budget-aware meal planner or a substitution" | Core = planner; substitution = built-in "swap" feature |
| Idea 1 Flyer-Synced Meal Architect | **Core feature** |
| Idea 2 Shelf-Rescue Substitution | "Out of stock? Swap" button on list items (stretch: QR shelf-tag scan) |
| Idea 3 Markdown-to-Menu | "Enjoy Tonight" tonight-dinner suggestions from markdowns |
| Idea 4 Allergy & Dietary Safe-Swap | Hard allergen filter, admin-approved product rules |
| Idea 5 Associate Restock Pulse | Admin: aggregated "missing item" reports (stretch) |
| Idea 6 Local & Canadian Cart Booster | "Buy Local" badge + 1-tap local swap within budget tolerance |
| Low-tech/older Atlantic shoppers | **Printable plan + list** ("tailored flyer" from the notes' greeter idea), large-text mode |
| Scene+ is the existing data engine | Fake Scene+ offers + points estimate per plan |
| ~2.4% net margins | Admin dashboard shows shrink saved and basket lift, so the pitch speaks in dollars |

---

## 3. Research: what similar products do and what we take

> **Note on locallinkcanada.com:** the domain **did not resolve** from our research environment (DNS lookup failed), and web search did not surface the site. We could not inspect it directly. Section 3.1 is based on the brief ("aggregated local deals, LocalLink style"). **Action for the team:** share screenshots or a description of LocalLink's main pages so we can match its layout precisely (see Open Questions §15).

### 3.1 LocalLink-style patterns we will keep (deal aggregator for local businesses)
- **Deal feed as the home page.** Cards with an image, a big price, the savings, a store name/distance and an expiry chip.
- **Location first.** Pick a postal code or store, and everything is scoped to "near you".
- **Category chips plus a filter bar** (Produce, Meat & Seafood, Bakery, Dairy, Pantry, Frozen, Local).
- **Two-sided marketplace.** Customers browse deals and businesses post them. For us the "business" side is **Sobeys store/banner admins**.
- **"Support local" framing**, which maps directly onto Sobeys' Community-Engaged value.

### 3.2 Competitive teardown

| Product | What it does | Borrow | Avoid / our gap to fill |
|---|---|---|---|
| **Flipp** (Canada) | Aggregates flyers. Search "butter" → every store with it on sale. Clip deals to a list | Search-across-deals, "clip to list", deal card density | No meal planning. User does the thinking |
| **reebee** (Canada) | Flyers + shopping list | Simple list UX | Same as Flipp |
| **MySmartGrocer** (beta, Canada) | Scans weekly Canadian flyer deals and builds a meal plan around what's on sale | Validates the exact concept: flyer → plan | Multi-retailer and no loyalty tie-in. **Our edge: Sobeys-owned data, Scene+, markdowns, in-store aisle info** |
| **SOSCuisine** (Canada) | Meal plans updated weekly to use flyer specials | Weekly cadence, nutrition-aware plans | Static, not per-household personalized |
| **Mealime** | Recipe-first planner, auto grocery list, diet filters | Clean onboarding ("pick your diet → allergies → dislikes"), consolidated list | Prices not tied to local deals |
| **Samsung Food (ex-Whisk)** | AI meal plans from dietary prefs, recipe personalization, plan → shopping list | Diet presets (vegan, GF, keto…), servings scaling, "swap ingredient" | Unvetted AI changes to recipes are a safety risk for allergies. **We use rules, not guesses** |
| **Flashfood** (Loblaw) / **FoodHero** (Empire/Sobeys partner) | Near-best-before markdowns (≥50% off) bought in-app, picked up in store | Urgency chips ("expires today"), pickup framing | Shopper still has to figure out *what to cook*. **Markdown-to-Menu solves that** |
| **Too Good To Go** | Surprise bags of surplus food | Impact counter ("kg of food saved") | Not plannable |
| **Sobeys / IGA / Foodland apps** | Digital Scene+ card, flyer browsing, load personalized offers, one-tap coupon activation, Voilà ordering | Scene+ card + "load offer" interaction. Matches existing Sobeys mental models | Flyer and recipes live separately. **We fuse them** |
| **Kroger / Edeka** (from notes) | Circular-to-recipe journeys → bigger multi-item baskets | Promo "anchor" item → full meal | — |

### 3.3 Positioning in one line
> Flipp tells you *what's on sale*, Mealime tells you *what to cook*, Flashfood tells you *what's about to expire*. **Family Table tells you what to cook this week, from what's on sale near you, for your family, under your budget.**

---

## 4. Personas

**Customers**
1. **Priya (busy parent, Halifax).** Family of 4, $180/week budget, one child has a peanut allergy, 30-minute weeknight cooking cap. Wants: "just tell me what to make and what to buy."
2. **Doug & Marie (retirees, rural NB, low-tech).** Household of 2, shop at Foodland, prefer a **printed list**, care about local products. Wants: big text, fewer taps, printable plan.
3. **Sam (student, Moncton).** Household of 1, $60/week, vegetarian, loves markdown deals. Wants: cheap, quick, little waste.

**Admins (store side)**
4. **Jordan (store merchandising lead).** Uploads and edits weekly deals, flags "Enjoy Tonight" markdowns, watches what's being planned.
5. **Alex (category/nutrition reviewer).** Approves allergen and diet tags on products (the "human oversight" requirement).

---

## 5. Accounts, roles and permissions

| Capability | Customer | Admin |
|---|:-:|:-:|
| Create/edit household profile |  | — |
| Browse deals, recipes |  |  |
| Generate / edit / save meal plan |  | (preview as household) |
| Shopping list, print, swaps |  | — |
| Create/edit/expire deals & markdowns | — |  |
| Manage products, prices, aisles, origin | — |  |
| Approve allergen/diet tags (verification queue) | — |  |
| Manage recipes | — |  |
| View analytics dashboard (aggregated, anonymized) | — |  |
| View any individual customer's profile | — |  (privacy, aggregate only) |

**Demo logins (seeded):**
- Customer: `priya@demo.ca` / `demo1234` (also `doug@demo.ca`, `sam@demo.ca`)
- Admin: `admin@demo.ca` / `admin1234`

Auth: email + password (bcrypt hash), JWT in an httpOnly cookie, `role` claim = `customer | admin`. A **"Demo mode" switcher** on the login page signs in as a persona with one click, so it's fast during the pitch.

---

## 6. Sitemap

### Customer app
```
/                       Landing (value prop, "Build my week" CTA, sign in)
/onboarding             5-step household profile wizard
/home                   Dashboard: this week's plan summary, savings, Enjoy Tonight strip
/deals                  LocalLink-style deal feed (filters, categories, local badge)
/plan                   Weekly meal plan (Mon–Sun cards, regenerate, lock, swap meal)
/plan/meal/:id          Recipe detail: ingredients w/ deal tags, steps, allergen check
/list                   Shopping list grouped by aisle, totals, swaps, print
/tonight                Markdown-to-Menu: quick dinners from today's markdowns
/profile                Household settings, budget, store, accessibility prefs
```

### Admin console
```
/admin                  Overview dashboard (KPIs, charts)
/admin/deals            Deal table: create / edit / schedule / expire, CSV import
/admin/markdowns        "Enjoy Tonight" quick-add (item, % off, qty, expires)
/admin/products         Product catalog (price, aisle, origin, unit size)
/admin/verification     Allergen & diet tag approval queue
/admin/recipes          Recipe library (ingredients mapped to products)
/admin/insights         Ingredients most planned, deals driving plans, missing-item reports
```

---

## 7. Key screens (low-fi wireframes)

### 7.1 Onboarding wizard (customer), Mealime-style, one question per screen
```
Step 1  Who's at the table?     [Adults: 2] [Kids: 2]  (ages optional)
Step 2  Weekly grocery budget   [$ 180 ]   slider   "Strict" / "Flexible ±10%"
Step 3  Allergies (hard stop)   [Peanut ] [Tree nut] [Dairy] [Egg] [Gluten] [Soy] [Fish] [Shellfish] [Sesame]
        Diets                   [None] [Vegetarian] [Vegan] [Halal] [Kosher-style] [Low-sodium] [Diabetic-friendly]
Step 4  Kitchen reality         Max weeknight cook time [30 min]  Dinners to plan [5]  Leftovers OK? [Yes]
        Dislikes                [mushrooms] [+ add]
Step 5  Your store              [Sobeys Spring Garden (demo) ]   Prefer local products? [Yes]
        Accessibility           [Large text] [Print-friendly list]
                                                   [ Build my week → ]
```

### 7.2 Weekly plan (customer)
```

 Week of Dec 1 · Sobeys Spring Garden          Budget $180          
 Plan total $142.60    Saved $38.20 vs regular       
 +1,450 Scene+ pts (est.)   3 local products   0 allergen conflicts 

 MON  Sheet-pan chicken & roast veg   25 min  $14.20   2 deals  
 TUE  Leftover chicken quesadillas    15 min  $6.10    reuses Mon  
 WED  Maritime haddock chowder        30 min  $18.40   Local      
 THU  Beef & broccoli stir-fry        20 min  $16.90   Flyer      
 FRI   Enjoy Tonight: pork chops    20 min  $9.80   -40% markdown 

 [ Regenerate unlocked]  [Swap a meal]  [View shopping list →]     

```
Each meal card shows **why it was picked** ("chicken thighs 33% off · broccoli reused Thu"). That explanation is what makes the plan trustworthy.

### 7.3 Shopping list
- Grouped by **aisle** (the demo store has a fake aisle map), with checkboxes.
- Each line shows qty, regular price struck through, deal price, and a // badge.
- **"Out of stock? Swap"** → modal with 2–3 recipe-safe alternatives (same allergen profile, price-parity flag, aisle). This is Idea 2 in miniature.
- **"Buy local" toggle**: swaps in Atlantic/Canadian equivalents if the price delta is within the household's tolerance.
- **Print / "My Flyer" view**: a one-page, large-type plan + list for low-tech shoppers (the notes' greeter-flyer idea).

### 7.4 Deals feed (LocalLink-style)
Grid of deal cards: image · product · **big price** · "save $X (Y%)" · type chip (`Flyer`, `Scene+`, `Enjoy Tonight`, `Local`) · expiry · **"Use in my plan"** button (pins the item as a plan anchor).

### 7.5 Admin dashboard
```
KPI tiles:  Active households 312 · Plans generated this week 588 · Avg plan savings $31.40
            Markdown units rescued 1,204 · Est. shrink avoided $3,180 · Local share of basket 18%
Charts:     Plans per day (line) · Top 10 planned deal items (bar) · Markdown sell-through (bar)
Tables:     Deals expiring in 24h · Verification queue (7 pending) · Missing-item reports
```

### 7.6 Admin: deal editor
Form: product (search) · deal type · regular price · deal price/% · start/end · stores · Scene+ points bonus · "feature in plans" weight. Plus a **CSV import** for loading a whole flyer at once (good demo moment: "this is how a real flyer feed would plug in").

---

## 8. The meal-building engine

This is the "smart" part. It is deterministic and explainable, with no black-box AI on safety decisions.

### 8.1 Inputs
Household profile · store · current active deals (flyer, Scene+, markdown) · recipe library (ingredients mapped to products) · product catalog (price, unit size, allergen tags, diet tags, origin, aisle).

### 8.2 Pipeline
1. **Hard filter (safety).** Drop any recipe that contains a product with a household allergen, violates a diet, or exceeds the cook time. Only **admin-verified** tags count. Unverified products are treated as "may contain" and excluded for allergic households.
2. **Price each recipe** for this household: scale servings, map ingredients to products, apply the best active deal, and account for pack sizes (you buy a whole 1 kg bag even if the recipe uses 300 g).
3. **Score each recipe.**
   ```
   score = w1·deal_savings_pct
         + w2·markdown_bonus          (Enjoy Tonight items, time-sensitive)
         + w3·local_share             (if household prefers local)
         + w4·scene_points_value
         − w5·cost_per_serving
         + w6·preference_match        (liked cuisines, past ratings)
   ```
4. **Greedy plan assembly with ingredient overlap.** Pick the top recipe, then re-score the rest with a bonus for **reusing leftover pack quantities** already in the basket (e.g. the rest of the broccoli, half a bag of rice). Repeat until N dinners are chosen. This is what cuts waste.
5. **Budget check.** If total > budget, swap the most expensive meal for the best-scoring cheaper alternative. Repeat. If the budget is still impossible, tell the user honestly and suggest the gap ("$12 over; drop to 4 dinners or swap X").
6. **Variety constraints.** No protein more than twice. At least one vegetarian or fish night unless disliked.
7. **Explain.** Store human-readable reasons per meal for the UI.
8. **Respect locks.** Locked meals stay when the user regenerates.

### 8.3 Optional LLM layer (clearly scoped)
Only for **non-safety** extras: a friendly plan summary, "make this kid-friendlier" wording, recipe step rewrites. It is never allowed to decide allergen safety or prices. If used, call the Claude API from the Python backend. The demo must also work with it turned off.

---

## 9. Data model

```
users            id, email, password_hash, role(customer|admin), name, created_at
households       id, user_id, adults, kids, budget_weekly, budget_flex_pct, max_cook_min,
                 dinners_per_week, leftovers_ok, prefer_local, store_id,
                 large_text, print_friendly
household_allergens   household_id, allergen
household_diets       household_id, diet
household_dislikes    household_id, ingredient_name
stores           id, banner(Sobeys|IGA|Foodland|FreshCo|Safeway), name, city, province, postal, lat, lng
aisles           id, store_id, code, label            -- "A4 · Pasta & Sauces"
products         id, name, brand, category, unit_size, unit, regular_price, image_url,
                 origin(local_atlantic|canadian|import), aisle_code
product_tags     product_id, tag_type(allergen|diet), tag, verified(bool), verified_by, verified_at
deals            id, product_id, store_id|null(all), type(flyer|scene_plus|markdown),
                 deal_price, pct_off, scene_points, starts_at, ends_at, qty_available, weight
recipes          id, title, cuisine, cook_min, servings, image_url, steps_json, kid_friendly
recipe_ingredients    recipe_id, product_id, qty, unit, optional(bool)
substitutions    product_id, substitute_product_id, reason, verified
meal_plans       id, household_id, week_start, total_cost, total_savings, est_points, status
meal_plan_items  plan_id, day, recipe_id, locked, cost, reasons_json
shopping_list_items   plan_id, product_id, qty, price, deal_id, checked, swapped_from
missing_reports  id, store_id, product_id, reported_at    -- anonymous (Idea 5 stretch)
```

---

## 10. Fake data plan (synthetic, clearly labelled)

| Entity | Count | Notes |
|---|---|---|
| Stores | 4 | One per banner in Atlantic Canada (e.g. "Sobeys Spring Garden (Demo)", "Foodland Sackville (Demo)", "IGA Dieppe (Demo)", "FreshCo Dartmouth (Demo)") with fake addresses |
| Aisles | ~14 per store | Shared template |
| Products | ~150 | Realistic Canadian grocery prices (2026-ish). ~25% tagged local Atlantic (e.g. PEI potatoes, NS blueberries, NB maple syrup, haddock) |
| Deals | ~60 active | ~40 flyer, ~12 Scene+ (bonus points), ~8 Enjoy Tonight markdowns that expire within 24 h |
| Recipes | ~40 | Weeknight-friendly, mapped to products. Mix of chicken/beef/pork/fish/veg, plus several allergen-free options |
| Customers | 3 personas + ~300 synthetic households | Synthetic households only feed the admin analytics |
| Plan history | 4 weeks | So admin charts have trends |

Generation: a Python `seed.py` script using hand-written JSON for products and recipes (quality matters for the demo), plus `Faker` and `random` with a **fixed seed** for households and history (reproducible). A **"Rotate week"** admin button regenerates the deals so we can show plans change with the flyer.

Production path (pitch slide only): replace `seed.py` with feeds from the Sobeys flyer/pricing system, Scene+ offers API and store inventory. The API contract stays the same.

---

## 11. Responsible design (Hackathon Objective 3)

- **Privacy:** minimal profile (no names of kids, no health records). Admins see **aggregates only** (k-anonymity threshold: hide any stat with fewer than 10 households). Household data is deletable from Profile. Allergies stay on the household record and are never shared.
- **Safety:** allergen decisions use **admin-verified tags only**. Unverified = excluded for allergic households. Every recipe shows a "Checked against: peanut " banner plus "Always read the label" copy.
- **Accessibility:** WCAG 2.2 AA contrast, keyboard navigable, large-text mode, a print view for low-tech shoppers, no information conveyed by colour alone (badges have icons and text).
- **Fairness:** budget plans don't hide healthy options behind higher prices, and every plan meets a basic produce floor. Deal weighting is capped so promoted items can't push out cheaper non-promo options (shopper trust, notes §"Trust Friction").
- **Human oversight:** verification queue, admin can unpublish any recipe or deal, and plans are suggestions the user edits.
- **Price-parity promise:** swaps flag when the alternative costs more. No dynamic surge pricing.

---

## 12. Tech stack & architecture

Matches the team's preference: **Python backend, JavaScript frontend**.

```
 React (Vite) SPA 
  Customer routes      Admin routes (role-gated) 
  Tailwind CSS · React Router · TanStack Query    
  Recharts (admin charts)                         

                 JSON over HTTPS (/api/*)

 FastAPI (Python 3.12)                            
  auth · households · deals · recipes · plans     
  planner/ (engine: filter → price → score → fit) 
  admin/ (CRUD, CSV import, analytics)            
  SQLModel ORM  →  SQLite (demo) / Postgres later 
  seed.py (synthetic data)                        

```

### Repo layout
```
/backend
  app/main.py, app/auth.py, app/models.py, app/db.py
  app/routers/{auth,households,deals,recipes,plans,lists,admin}.py
  app/planner/{filters,pricing,scoring,assemble,explain}.py
  app/seed/{seed.py, products.json, recipes.json, stores.json}
  tests/test_planner.py
/frontend
  src/pages/{customer,admin}/..., src/components/..., src/api/...
BLUEPRINT.md
```

### Core API
```
POST /api/auth/login | /logout | /register         GET /api/auth/me
GET/PUT /api/household
GET  /api/deals?store=&category=&type=&local=
GET  /api/recipes/:id
POST /api/plans/generate          {week_start, locked_recipe_ids[], anchor_product_ids[]}
GET  /api/plans/current           PATCH /api/plans/:id/items/:day  (swap/lock)
GET  /api/plans/:id/list          GET /api/products/:id/substitutes?household=
GET  /api/tonight                 (markdown → quick recipes)
-- admin (role=admin) --
CRUD /api/admin/deals | products | recipes      POST /api/admin/deals/import (CSV)
GET  /api/admin/verification      POST /api/admin/verification/:tag_id/approve
GET  /api/admin/analytics/overview | top-items | markdown-sellthrough
POST /api/admin/demo/rotate-week
```

---

## 13. Visual design direction

- **Direction: "Market Editorial".** Paper-cream surfaces, deep forest green, tomato-red accent, Fraunces serif headlines
  with italic kickers, DM Sans body text. It reads like a market flyer crossed with a food magazine, deliberately unlike
  LocalLink's look.
- **Illustrations:** flat, outlined SVG drawings of each dish (plates, bowls, pans, boards, glasses) and ingredient,
  composed from shared parts so the art always matches the recipe. No stock photos.
- **Badges:** text chips with line icons for Flyer, Scene+, Enjoy Tonight, Atlantic local and Compliments. No emoji.
- **Motion:** short fades and staggered reveals only, all switched off under `prefers-reduced-motion`.
- **Accessibility:** WCAG AA contrast in light and dark themes (checked with axe-core), larger-text toggle, skip link,
  keyboard-reachable controls.
- **Branding caution:** no real Sobeys logos. A text wordmark with "by Sobeys" and a clear prototype note in the footer.

---

## 14. Demo script (≈4 minutes)

1. **Problem (30s):** the $31B network on ~2.4% margins, and families who plan in one place and shop in another.
2. **Priya signs in → onboarding (45s):** family of 4, $180, peanut allergy, 30 min.
3. **Build my week (60s):** plan appears with savings, Scene+ points, local items and "why this meal" reasons. Lock Monday and regenerate.
4. **Shopping list (30s):** aisle-sorted. Hit "Out of stock? Swap" on one item → safe alternative. Print view.
5. **Switch to admin (60s):** add an "Enjoy Tonight" markdown on pork chops → back to Priya → Friday becomes the markdown meal. Show the verification queue and the dashboard (shrink avoided, basket lift).
6. **Doug (15s):** large text plus the printed "My Flyer". Low-tech shoppers are included.
7. **Pilot ask (20s):** 3 Atlantic stores, 8 weeks, measure spend per household, markdown sell-through and plan → basket conversion.

---

## 15. Build plan, pilot & open questions

### Milestones
| # | Deliverable | Est. |
|---|---|---|
| M1 | Repo scaffold (FastAPI + Vite), auth with 2 roles, seed data | 0.5 day |
| M2 | Planner engine + unit tests (allergen filter, budget, overlap) | 1 day |
| M3 | Customer: onboarding, plan, list, deals | 1 day |
| M4 | Admin: deals CRUD, markdown quick-add, verification queue, dashboard | 1 day |
| M5 | Tonight (markdown-to-menu), swaps, print view, polish, demo script rehearsal | 0.5–1 day |
| Stretch | QR shelf-tag swap, missing-item reports (Restock Pulse), optional LLM summary | — |

### Pilot proposal (for the pitch)
3 Atlantic stores (one each of Sobeys, Foodland and IGA), 8 weeks, opt-in Scene+ members. KPIs: weekly spend vs. control, % of plan items bought, markdown sell-through, local share of basket, and customer satisfaction (CSAT).

### Open questions for the team
1. **LocalLink:** we couldn't load locallinkcanada.com. Which specific pages or patterns should we mirror (deal cards, map view, business profiles, colours)? Screenshots would help.
2. Is the demo **web-only**, or should it be mobile-first (a PWA)?
3. Should we include the optional LLM summary, or keep it 100% rule-based for the pitch?
4. Which store and city should the demo be set in?
5. Is a separate "store teammate" role (Restock Pulse) needed, or are 2 roles enough?

---

### Sources consulted
- Team notes: `Sobeys_Notes.pdf`
- Flipp app: https://apps.apple.com/ca/app/flipp-flyers-shopping-deals/id725097967
- reebee app: https://apps.apple.com/ca/app/reebee/id558297215
- MySmartGrocer (Product Hunt): https://www.producthunt.com/products/mysmartgrocer/reviews
- SOSCuisine: https://soscuisine.com/?p=43923
- Samsung Food launch: https://news.samsung.com/ca/samsung-announces-global-launch-of-samsung-food-an-ai-powered-personalized-food-and-recipe-service
- Flashfood / Loblaw: https://flashfood.com/en/press/Loblaw-and-Flashfood-helped-Canadians-save-over-50-million-on-groceries-in-2024
- FoodHero × Empire: https://canadiangrocer.com/grocers-are-tackling-food-waste-and-helping-shoppers-save
- Scene+ FAQ (Sobeys): https://www.sobeys.com/sceneplus/faq
- Foodland app listing: https://apps.apple.com/ca/app/foodland/id6449257544
- IGA app listing: https://apps.apple.com/ca/app/iga/id1078642484
- Canadian grocery saving apps roundup: https://www.narcity.com/save-on-groceries-apps-help-lower-your-bill

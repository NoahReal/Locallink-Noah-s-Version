# LocalLink Hotel Price Audit: Findings and Fix Instructions

> **For Claude Code.** This is a self-contained brief. It supersedes `PRICING_FIX_PROMPT.md`.
> Work in the repository that contains the LocalLink backend (Python) and frontend (JavaScript/React).
> Read the whole file before you change anything. Section 6 is the task list and section 7 is the definition of done.

---

## 1. Summary

An audit was run against production (`backend.locallinkcanada.com`) on 2026-11-17.

**Result: 19 of 50 audited hotels (38%) fail a 3% accuracy rule.** Across all 5,413 hotels returned by 16 city searches, **43% show a headline price more than 3% below what the guest actually pays.**

LiteAPI's data is internally correct. **The defects are in how LocalLink computes, labels and displays prices:**

| # | Defect | Severity | Scope |
|---|---|---|---|
| D1 | Headline price leaves out taxes and fees paid at the property | Critical | 2,340 / 5,413 results (43%) are more than 3% under the real cost; worst is +197% |
| D2 | One search result is about 20× too high (wrong currency or units) | Critical | 1 confirmed; may be more (backend flagged it `price_outlier` and showed it anyway) |
| D3 | "incl. taxes" shown while money is still due at the property | High | 258 results (4.8%) |
| D4 | Search price differs from the hotel-page price by 6–10% | Medium | 2 of 50 in the audit; a third (−9.7%) on the re-run |
| D5 | Missing `tax_label` (null) | Low | 98 of 5,413 results (68 in Bangkok, 15 in London) |
| D6 | Tax-line classifier misses common LiteAPI descriptions | Low (no effect on totals today) | 36 of 60 results in an earlier NYC sample |
| D7 | Mexico City geocoded to the centre of the country, so all distances are about 550 km | Medium (not price) | All 141 Mexico City results |
| D8 | Dubai search returns HTTP 403 | Medium (not price) | Every Dubai search |
| D9 | Tokyo returns only 20 hotels (Paris returns 1,163) | Low; investigate | Tokyo |

What already works and **must not regress**:
- room price + included taxes = total (50/50)
- per-night × nights = total (50/50)
- taxes and fees scale linearly with the number of nights (verified 1 night vs 3 nights)
- search price matches the hotel-page price for 47 of 50 hotels
- CAD handling is correct everywhere except D2

---

## 2. Method (so you can reproduce it)

- **Endpoints called** (public, the same ones the frontend calls):
  - `GET /booking/hotel-search?city=<city>&check_in=2026-12-08&check_out=2026-12-11&guests=2&currency=CAD`
  - `POST /booking/hotel-rates` with body `{"hotel_id","check_in","check_out","guests":2,"currency":"CAD","city"}`
- **Cities (17):** New York City, Toronto, Halifax, Vancouver, Montreal, Las Vegas, Miami, Mexico City, Paris, London, Barcelona, Rome, Lisbon, Dubai (403), Tokyo, Bangkok, Sydney.
- **Sample:** in each city, the cheapest, middle and most expensive result, plus the 75th-percentile hotel in NYC and London = **50 hotels**, from 1-star to 5-star.
- **The 3% rule:** a hotel fails if any shown number differs by more than 3% from the true cost or from another LocalLink surface for the same offer.
- **True cost per night** = (`total_price` + Σ `taxes[].amount` where `included == false`) / nights.
- **Limitation:** no comparison with external market prices was possible (Booking, Google and Kayak were not reachable from the audit environment). LiteAPI's `suggestedSellingPrice` would be the in-house benchmark, but the backend currently drops it (see task T6).

A reusable audit script is in **Appendix A**. Commit it as `scripts/price_audit.py`.

---

## 3. Evidence

### D1: Headline price leaves out money due at the property

The backend sets `price_per_night = total_price / nights`, where `total_price` contains only the **included** tax lines. Lines with `included: false` (resort fees, destination fees, city or tourist taxes) are returned in `taxes[]` and `taxes_due`, but never enter the headline price, the sort order or the "Lowest price" badge.

| Hotel (id) | City | Shown/night | Due at property (stay) | True/night | Error |
|---|---|---|---|---|---|
| Rio Hotel & Casino (lp1df47) | Las Vegas | 42.67 | 251.75 (Destination tax 28.70 + Resort fee 223.05) | 126.59 | **+196.7%** |
| Oceanside Hotel and Suites (lp91873) | Miami | 72.41 | 137.26 (Resort fee) | 118.16 | **+63.2%** |
| WOT Patio Social | Lisbon | 61.21 | 38.61 | 74.08 | +21.0% |
| Citadines Ramblas | Barcelona | 189.43 | 98.67 | 222.31 | +17.4% |
| hu Roma Camping In Town (lp5a4fa) | Rome | 59.93 | 29.00 (City tax) | 69.60 | +16.1% |
| Upgraded Ensuite Rooms | Toronto | 91.18 | 42.75 | 105.43 | +15.6% |
| hotelF1 Paris Saint-Denis (lp8d697) | Paris | 53.11 | 20.76 (Sales Service Tax 0.94 + Government Tax 15.10 + City Fee 4.72) | 60.03 | +13.0% |
| DoubleTree Ocean Point (lp308ad) | Miami | 296.00 | 107.24 (Resort Charge) | 331.75 | +12.1% |
| Holiday Inn Rome Eur | Rome | 195.05 | 70.83 | 218.66 | +12.1% |
| Hotel 3K Madrid | Lisbon | 146.89 | 37.74 | 159.48 | +8.6% |
| Hotel Quartier des Spectacles | Montreal | 78.72 | 19.23 | 85.13 | +8.1% |
| Nobu Las Vegas | Las Vegas | 1,442.56 | 267.24 | 1,531.64 | +6.2% |
| ibis Styles Alesia Montparnasse | Paris | 284.01 | 52.20 | 301.41 | +6.1% |
| Ibis Barcelona Molins de Rei | Barcelona | 82.14 | 9.36 | 85.26 | +3.8% |
| Holiday Inn NYC Wall St | NYC | 715.87 | 73.82 | 740.47 | +3.4% |

Share of each city's results that are more than 3% under the true cost:

| City | Results | > 3% under | % |
|---|---|---|---|
| Rome | 534 | 508 | **95%** |
| Paris | 1,163 | 1,060 | **91%** |
| Barcelona | 226 | 194 | **86%** |
| Lisbon | 254 | 211 | **83%** |
| Miami | 221 | 103 | 47% |
| Las Vegas | 136 | 59 | 43% |
| New York City | 490 | 134 | 27% |
| Mexico City | 141 | 32 | 23% |
| Montreal | 97 | 12 | 12% |
| London | 493 | 16 | 3% |
| Toronto | 154 | 5 | 3% |
| Bangkok, Sydney, Vancouver, Halifax, Tokyo | — | ≤ 4 each | 0–1% |

Pattern: European city/tourist taxes and US resort fees are always returned with `included: false`.

### D2: Search result about 20× too high (Hotel MX aeropuerto CDMX, `lp73b43`)

| Field | `/hotel-search` | `/hotel-rates` (same hotel, dates, guests) | Ratio |
|---|---|---|---|
| Total (3 nights) | 10,731.25 "CAD" | 532.98 CAD | 20.13 |
| Per night | 3,577.08 | 177.66 | 20.13 |
| City tax | 308.14 | 15.30 | 20.14 |
| VAT | 1,408.65 | 69.96 | 20.14 |

Every money field in the search result is scaled by the same factor of about 20.1, while `currency` says `CAD`. The hotel-rates numbers are plausible: Mexico City's lodging tax is about 3.5% and VAT is 16%. **Hypothesis:** the search path uses a supplier amount in another currency (or applies FX twice or the wrong way round) and labels it CAD. The backend already tagged it `price_outlier`, but nothing acts on that tag. **Find the root cause in the search path; don't just filter outliers.**

### D3: Wrong "incl. taxes" label

The label appears to ignore excluded **fees** (and some excluded taxes). Examples where `tax_label == "incl. taxes"` while there is money due:

| Hotel | Excluded lines |
|---|---|
| Rio Las Vegas | Destination tax 28.70, Resort fee 223.05 |
| Oceanside Miami | Resort fee 137.26 |
| DoubleTree Ocean Point Miami | Resort Charge 107.24 |
| Four Seasons Surf Club Miami | Resort Fee 235.92 |
| Nobu Las Vegas | 267.24 |
| Holiday Inn NYC Wall St | 73.82 |
| NU Hotel Brooklyn (earlier test) | hotel page: 4 rates say "incl. taxes" with "Pay at the hotel: Fees CA$40.93" |

258 of 5,413 results (4.8%) have this problem.

### D4: Search and hotel page disagree

| Hotel | Search total | Hotel page cheapest total | Diff |
|---|---|---|---|
| Comfort Suites Downtown Montreal (lp1e311) | 617.72 | 574.79 | −7.0% |
| DoubleTree Ocean Point Miami (lp308ad) | 888.00 | 834.05 | −6.1% |
| Candlewood Suites Miami Doral (lp2740a), re-run | 291.69/night | 263.48/night | −9.7% |

The calls were minutes apart. The likely cause is a search cache holding stale rates, or the search keeping a different offer than the cheapest one. Note: `offer_id` from search was **never** found among the hotel-rates offers (0/50); offer ids are regenerated per call. So the frontend can't reconcile by offer id and must re-price on the hotel page.

### D5: `tax_label: null`
98 results in all: Bangkok 68, London 15, Las Vegas 7, Sydney 3, Paris 2, and 1 each in NYC, Miami and Barcelona. Examples: Centaur Inn (Bangkok), Motel 6 Elizabeth NJ.

### D6: Unclassified tax descriptions
Descriptions seen in production; every one of these must classify:
`TAX, LODGING, SALESTAX, Fee, Accommodation Tax, City Tax, City tax, Sales Tax, TaxPercent, TaxAmount, taxes, Government Tax, government tax, Residential Tax, State Tax, Tourism Tax, "Occupancy Tax " (trailing space), Service Charge, Municipality Fee, ExtraPersonCharge, Resort fee, Resort Fee, Resort Charge, Property service charge, Facilities Fee, Room Tourism, Room Tax, Tourism Fee, City Fee, Electricity Fee, Local Council Tax, Destination tax, VAT, Sales Service Tax`.

### D7: Mexico City geocoding
`/hotel-search` returns `centre = {lat: 23.6585, lon: -102.0077}` (the geographic centre of Mexico) for "Mexico City, Mexico". The hotels themselves are at about (19.43, −99.14). Every `distance_km` is about 550, so distance sorting, "near centre" filters and the map are all wrong there.

### D8: Dubai returns 403
`GET /booking/hotel-search?city=Dubai, United Arab Emirates&...` returns HTTP 403. Find out whether this is deliberate (a sanctions or region block). If it is deliberate, return a clear 4xx with a message the UI can show. If not, fix it.

### D9: Tokyo returns only 20 results
Investigate whether this is a geocoding radius or supplier limit. Not a price-accuracy bug.

### Prices that need a market check (not proven wrong)
- Hampton Inn Manhattan Chelsea: CA$1,291.77/night for a small queen room (about US$900).
- Pullman Tokyo Tamachi: CA$779.56.
- Holiday Inn NYC Wall St: CA$715.87.

Luxury hotels showing only suites (Ritz-Carlton Central Park CA$7,271.69, Hotel de Crillon CA$8,162.21, the DOUGLAS Vancouver CA$5,720.08) are plausible if standard rooms were sold out. Once T6 is done, these become automatic `market_gap` checks.

---

## 4. Root-cause hypotheses (verify each in code)

1. **D1:** the price builder computes the headline from `retailRate.total` (or the equivalent) and treats `taxesAndFees[included=false]` as display-only.
2. **D3:** the label is derived from the *descriptions* of excluded lines, or only from lines classified as `tax`, instead of from `sum(excluded amounts) > 0`.
3. **D2:** the search path and the hotel-rates path use different code (or different LiteAPI calls or currency parameters). The search path converts, or fails to convert, a non-CAD amount.
4. **D4:** the search response is cached longer than rates stay valid, or the search picks a different "representative" rate than the hotel page's cheapest one.
5. **D7:** the geocoder resolves "Mexico City, Mexico" to the country; it should be constrained to a locality/city result.
6. **General:** five overlapping price fields (`price_per_night`, `nightly_rate`, `total_price`, `total_stay_rate`, `charge_total`, plus camelCase twins) mean several code paths compute prices independently.

---

## 5. Target price model

Implement **one** function, used by every endpoint that returns a price (search, hotel-rates, hotel-picks, itinerary suggestions, prebook, booking summary):

```python
def build_price(rate, nights: int, rooms: int, display_currency: str, fx) -> Price: ...
```

It returns this exact shape (Decimal internally; round to 2 dp only when serialising):

```json
"price": {
  "currency": "CAD",
  "nights": 3,
  "rooms": 1,
  "charged_now": 128.01,
  "due_at_property": 251.75,
  "total_stay": 379.76,
  "per_night": 126.59,
  "base_per_night": 37.78,
  "lines": [
    {"kind": "tax", "label": "Destination tax", "amount": 28.70, "currency": "CAD", "included": false},
    {"kind": "fee", "label": "Resort fee", "amount": 223.05, "currency": "CAD", "included": false}
  ],
  "label": "incl. CA$251.75 due at property",
  "market_per_night": null,
  "warnings": []
}
```

Rules:
- `total_stay = charged_now + due_at_property`; `per_night = total_stay / nights / rooms`.
- `label` is derived **only** from `due_at_property`. If it's 0, the label is `"all taxes & fees included"`. Otherwise it's `"incl. <CUR><amount> due at property"`. It is never null.
- Lines in another currency are converted with the same FX source as everything else, and keep their original currency. If conversion is impossible, add the warning `due_currency_unknown` and still show the line.
- Classifier: normalise descriptions (strip whitespace, lowercase, remove spaces and underscores), then map through a table that covers every description in D6. Anything containing `fee` or `charge` is a `fee`, anything containing `tax` or `vat` is a `tax`, everything else is `other` with the warning `unclassified_line`. Classification must never change totals.
- Keep LiteAPI's `suggestedSellingPrice`; convert it to `market_per_night` in the display currency.
- **Sanity guard:** if `per_night` is more than 5× or less than 0.2× the city median for the same search, or a hotel-rates re-price differs by more than 3%, add the warning `price_inconsistent`. Log it, and exclude the result from "Lowest price" badges and price-sorted top slots until it has been re-priced. Never silently show a `price_outlier` as the cheapest or headline price.

---

## 6. Tasks (in order, small commits)

- **T1. Price model and tests.** Add `build_price` and the classifier table, with pytest tests (section 7).
- **T2. Backend migration.** Route search, hotel-rates, hotel-picks, prebook and booking summary through `build_price`. Keep the legacy fields for one release as aliases **computed from** `price` (mark them deprecated). Delete any other price arithmetic.
- **T3. Fix D2.** Find why the search path produces 20× amounts for `lp73b43`. Add a regression test with a recorded fixture. Then scan every city in Appendix A for search ↔ hotel-rates ratios outside 0.97–1.03.
- **T4. Fix D4.** Make the search cache TTL shorter than the rate validity, or re-price the displayed rate on the hotel page and show the hotel-page price as the source of truth. Search and hotel page must agree within 3% for the same hotel, dates and guests at the same moment.
- **T5. Frontend.** Every price surface reads only `price.per_night`, `price.total_stay` and `price.label`. The surfaces are: search cards, "Tonight near you", map pins, hotel page room rows, the "Your stay" sidebar ("Lowest per night"), itinerary hotel suggestions, checkout summary and My Bookings. Show the all-in price as the headline. Under it, when `due_at_property > 0`, show "CA$X charged now · CA$Y due at property". Sorting and "Lowest price" use `total_stay`. Show cancellation deadlines in the hotel's local time zone with its abbreviation (the screenshots showed the browser's "AST" for a New York hotel). Grep the frontend for every old price field name and remove its uses.
- **T6. Market benchmark.** Return `market_per_night` (from `suggestedSellingPrice`). Add the warning `market_gap` when it differs by more than 3% from `per_night`, and log it. **Do not change margin or commission settings.** Report what margin is currently sent and whether `charged_now` sits above the market price.
- **T7. Non-price defects.** Fix the D7 geocoding (constrain to city/locality results; add a test that "Mexico City, Mexico" resolves within 30 km of 19.43, −99.13). Investigate D8 (Dubai 403) and D9 (Tokyo 20 results), and fix them or document why.
- **T8. Audit script.** Commit Appendix A as `scripts/price_audit.py` and run it (section 7).

Constraints:
- Do not hide, drop or filter rates to make the audit pass.
- Do not touch LiteAPI margin or commission configuration.
- Do not change booking or charging behaviour: `charged_now` must still equal what prebook/book charges.
- Do not log full API keys.

---

## 7. Definition of done

**Unit tests (pytest, with fixtures recorded from real LiteAPI responses under `tests/fixtures/liteapi/`):**
1. Rio fixture: `charged_now 128.01`, `due_at_property 251.75`, `total_stay 379.76`, `per_night 126.59`, label `"incl. CA$251.75 due at property"`.
2. NU Hotel fixture: room 158.06 + included 22.54 + due 40.65 gives `per_night 221.25`.
3. A rate with only included lines gives `due_at_property == 0` and the label `"all taxes & fees included"`.
4. The same hotel for 1 night vs 3 nights: `due_at_property` scales ×3, and `per_night` is within 0.01 of `total_stay / 3`.
5. Two rooms: `per_night` is per room per night.
6. Every description in D6 classifies without `unclassified_line`.
7. A due-at-property line in USD with CAD display is converted, and its original currency is kept.
8. `lp73b43` regression: search and hotel-rates `per_night` are within 3%.
9. Property test: `total_stay == charged_now + due_at_property` exactly (Decimal) for random fixtures.
10. The label is never null.
11. Frontend: the card, room row and sidebar render identical numbers for the same rate, and show the due-at-property line when it is > 0.

**Production audit (`scripts/price_audit.py`, Appendix A) after deploy. It must report:**
- **0** results where headline `per_night` is more than 3% below the true cost (all cities).
- **0** results where the label says "included" while `due_at_property > 0`.
- **0** null labels.
- **0** sampled hotels where search and hotel-rates `per_night` differ by more than 3%.
- Mexico City `centre` within 30 km of the city centre.
- A `market_gap` table (informational; it needs a business decision, not a code fix).

Finish with a summary: what changed, which fields were removed or deprecated, the audit output, the root causes of D2, D4 and D7, and any remaining hotel over 3% with the reason.

---

## Appendix A: `scripts/price_audit.py`

```python
"""LocalLink hotel price audit. Usage: python scripts/price_audit.py [--base URL] [--checkin YYYY-MM-DD --checkout YYYY-MM-DD]
Exits 1 if any hard check fails. Works with the legacy response fields and the new `price` object."""
import argparse, json, math, statistics, sys, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

CITIES = ["New York City, New York, USA", "Toronto, Ontario, Canada", "Halifax, Nova Scotia, Canada",
          "Vancouver, British Columbia, Canada", "Montreal, Quebec, Canada", "Las Vegas, Nevada, USA",
          "Miami, Florida, USA", "Mexico City, Mexico", "Paris, France", "London, United Kingdom",
          "Barcelona, Spain", "Rome, Italy", "Lisbon, Portugal", "Dubai, United Arab Emirates",
          "Tokyo, Japan", "Bangkok, Thailand", "Sydney, Australia"]
TOL = 0.03

def http(url, body=None, timeout=180):
    req = urllib.request.Request(url, data=json.dumps(body).encode() if body else None,
                                 headers={"Content-Type": "application/json", "Origin": "https://www.locallinkcanada.com"},
                                 method="POST" if body else "GET")
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.load(r)

def norm(h, nights):
    """Return (per_night_shown, true_per_night, label, due) from either schema."""
    p = h.get("price")
    if p:
        return p["per_night"], p["total_stay"] / nights / p.get("rooms", 1), p.get("label"), p["due_at_property"]
    due = sum(t["amount"] for t in h.get("taxes", []) if not t.get("included"))
    total = h.get("total_price") or h.get("price")
    return h["price_per_night"], (total + due) / nights / (h.get("rooms") or 1), h.get("tax_label") or h.get("taxLabel"), due

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="https://backend.locallinkcanada.com/booking")
    ap.add_argument("--checkin", default="2026-12-08"); ap.add_argument("--checkout", default="2026-12-11")
    a = ap.parse_args()
    from datetime import date
    nights = (date.fromisoformat(a.checkout) - date.fromisoformat(a.checkin)).days
    fails, info = [], []

    def search(city):
        q = urllib.parse.urlencode({"city": city, "check_in": a.checkin, "check_out": a.checkout, "guests": 2, "currency": "CAD"})
        try: return city, http(f"{a.base}/hotel-search?{q}")
        except Exception as e: return city, {"error": str(e)}
    with ThreadPoolExecutor(6) as ex: results = dict(ex.map(search, CITIES))

    sample = []
    for city, d in results.items():
        hs = [h for h in d.get("results", []) if (h.get("price") or h.get("price_per_night"))]
        if "error" in d or not hs:
            fails.append(f"[search] {city}: {d.get('error', 'no results')}"); continue
        c = d.get("centre") or {}
        lat = statistics.median(h["latitude"] for h in hs); lon = statistics.median(h["longitude"] for h in hs)
        if c and math.dist((c["lat"], c["lon"]), (lat, lon)) > 0.3:
            fails.append(f"[geo] {city}: centre {c} far from hotel median ({lat:.3f},{lon:.3f})")
        under = wrong_label = null_label = 0
        for h in hs:
            shown, true, label, due = norm(h, nights)
            if true > shown * (1 + TOL): under += 1
            if label is None: null_label += 1
            elif label.lower().startswith("incl") and "due" not in label.lower() and due > 0.005: wrong_label += 1
        for name, n in (("headline >3% under true cost", under), ("label says included but money due", wrong_label), ("null label", null_label)):
            if n: fails.append(f"[{name}] {city}: {n}/{len(hs)}")
        hs.sort(key=lambda h: norm(h, nights)[0])
        for i in sorted({0, len(hs) // 2, len(hs) - 1}): sample.append((city, hs[i]))

    def reprice(item):
        city, h = item
        try:
            r = http(f"{a.base}/hotel-rates", {"hotel_id": h["id"], "check_in": a.checkin, "check_out": a.checkout,
                                               "guests": 2, "currency": "CAD", "city": city})
        except Exception as e:
            return city, h, None, str(e)
        prices = []
        for room in r.get("rooms", []):
            for x in room.get("rates", []):
                prices.append(x["price"]["per_night"] if isinstance(x.get("price"), dict) else x.get("perNight") or x["price"] / nights)
        return city, h, min(prices) if prices else None, None
    with ThreadPoolExecutor(6) as ex:
        for city, h, detail, err in ex.map(reprice, sample):
            shown = norm(h, nights)[0]
            if err or detail is None:
                fails.append(f"[hotel-rates] {city} {h['name']}: {err or 'no rates'}"); continue
            if abs(detail - shown) / shown > TOL:
                fails.append(f"[search≠detail] {city} {h['name']} ({h['id']}): search {shown:.2f} vs page {detail:.2f} ({(detail/shown-1)*100:+.1f}%)")
            m = (h.get("price") or {}).get("market_per_night")
            if m and abs(shown - m) / m > TOL:
                info.append(f"[market_gap] {city} {h['name']}: ours {shown:.2f} vs market {m:.2f} ({(shown/m-1)*100:+.1f}%)")

    print(f"Sampled {len(sample)} hotels across {len(CITIES)} cities, {a.checkin}→{a.checkout}, 2 guests, CAD\n")
    print("FAILURES:" if fails else "No hard failures.")
    for f in fails: print("  " + f)
    if info:
        print("\nINFO (needs business decision):")
        for i in info: print("  " + i)
    sys.exit(1 if fails else 0)

if __name__ == "__main__":
    main()
```

Run it before the fix (expect failures matching section 3) and after (expect `No hard failures.`). Expected failures that are not price-related: Dubai (until D8 is resolved) and the Mexico City `[geo]` check (until D7 is fixed).

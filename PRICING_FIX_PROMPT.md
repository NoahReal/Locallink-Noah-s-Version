You are fixing hotel price accuracy in LocalLink (Python backend, JavaScript frontend). Hotel rates come from LiteAPI v3 (`POST /v3.0/hotels/rates`). The backend serves them via `GET /booking/hotel-search`, `GET /booking/hotel-details/{id}` and `POST /booking/hotel-rates`; the frontend renders search cards, the "Tonight near you" picks, the hotel page room list, and the "Your stay" sidebar.

## The problem (verified against production on 2026-11-16)

The price we show as the headline is NOT what the guest pays. It equals `room price + taxes marked included`, and silently excludes every tax/fee LiteAPI marks `included: false` (resort fees, destination fees, NYC city tax), which the guest pays at the hotel.

Real examples from `/booking/hotel-search` (NYC, 1 night, 2 guests, CAD):

| Hotel | Shown/night | Due at hotel | True total | Error |
|---|---|---|---|---|
| NU Hotel (lp42939) | 180.60 | 40.65 (City tax 4.99 + Resort fee 35.66) | 221.25 | 22.5% |
| Americas Best Value Inn Avenel | 100.09 | 15.01 | 115.10 | 15.0% |
| Hotel Mint JFK | 119.22 | 4.99 | 124.21 | 4.2% |
| Knights Inn Brooklyn Sunset Park | 165.14 | 5.45 | 170.59 | 3.3% (labelled "incl. taxes"!) |
| Red Roof Inn PLUS+ Secaucus | 155.94 | 5.04 | 160.98 | 3.2% (labelled "incl. taxes"!) |

On the NU Hotel page, rates show "incl. taxes" while "Pay at the hotel: Fees CA$40.93" sits underneath (10–18% error).

Other defects found:
1. `tax_label` / `taxLabel` says "incl. taxes" when `taxes_due > 0`, and is sometimes `null`.
2. The tax-line classifier misses common LiteAPI descriptions, so 36/60 results carry `price_warnings: ["unclassified_line"]`. Descriptions seen: TAX, LODGING, SALESTAX, Fee, Accommodation Tax, City Tax/City tax, Sales Tax, TaxPercent, TaxAmount, taxes, Government Tax, Residential Tax, State Tax, Tourism Tax, "Occupancy Tax " (trailing space), Service Charge, Municipality Fee, ExtraPersonCharge, Resort fee/Resort Fee, Property service charge, Facilities Fee, Room Tourism, Room Tax, Tourism Fee, City Fee, Electricity Fee, Local Council Tax, Destination tax.
3. Each result carries five overlapping price fields (`price_per_night`, `nightly_rate`, `total_price`, `total_stay_rate`, `charge_total`) plus camelCase twins on `/hotel-rates`. Different UI components may read different ones.
4. LiteAPI's `suggestedSellingPrice` (the public/parity price) is dropped, so we cannot benchmark against market price.
5. `star_suspect` warnings exist (e.g. Comfort Suites at Woodbridge listed as 4 stars) but nothing acts on them.

Already correct (do not break): room + included taxes arithmetic, search price == hotel-page price, taxes scaling linearly with nights, CAD currency handling.

## What to build

### 1. One canonical price model (backend)
Create a single function (e.g. `build_price(rate, nights, rooms) -> Price`) used by EVERY endpoint that returns prices. No other code may compute prices. Return one nested object per rate:

```json
"price": {
  "currency": "CAD",
  "nights": 3, "rooms": 1,
  "charged_now": 486.54,          // what we charge at checkout (LiteAPI total, incl. our margin)
  "due_at_property": 15.11,       // sum of included:false lines, converted to `currency`
  "total_stay": 501.65,           // charged_now + due_at_property  <- the headline basis
  "per_night": 167.22,            // total_stay / nights / rooms, rounded at the END only
  "base_per_night": 141.20,       // before any tax/fee, for the "before taxes" line
  "lines": [{"kind": "tax|fee|other", "label": "City tax", "amount": 4.99, "included": false}],
  "label": "all taxes & fees included" | "incl. CA$X due at property",
  "market_per_night": 170.10,     // from suggestedSellingPrice, null if absent
  "warnings": []
}
```

Rules:
- Use Decimal (not float) for all money math; round to 2 dp only for output.
- `due_at_property` lines may come in a different currency from the rate; convert using the same FX source as everything else and record the currency on the line. If conversion is impossible, add warning `due_currency_unknown` and do NOT hide the line.
- The label is derived ONLY from `due_at_property`: 0 -> "all taxes & fees included"; >0 -> "incl. CA$X due at property". Never null.
- Classifier: normalise descriptions (strip, lower, remove spaces/underscores) and map with a table covering every description listed above; anything containing "fee"/"charge" -> fee, "tax" -> tax, else `other` + `unclassified_line`. Unclassified must never change totals, only grouping.
- Remove the duplicate legacy fields once the frontend is migrated (keep them for one release as aliases computed FROM the canonical object, with a deprecation comment).
- Never drop `suggestedSellingPrice`; convert it to per-night in display currency.

### 2. Frontend
- Every price surface (search cards, Tonight near you, map pins, hotel page room rates, sidebar "Lowest per night", itinerary hotel suggestions, booking/checkout summary) reads ONLY `price.per_night` / `price.total_stay` / `price.label`. Grep for every other price field and remove its use.
- Show the headline as the all-in price. Under it: "CA$X charged now · CA$Y due at property" when Y > 0.
- Sorting and "Lowest price" badges use `price.total_stay`, not the charged-now amount.
- Cancellation deadlines: show in the hotel's local time zone with its abbreviation, not the browser's.

### 3. Guard rails
- Backend: if `abs(per_night - market_per_night) / market_per_night > 0.03`, add warning `market_gap` and log hotel id, dates, both prices. Don't hide the rate, but log it so we can audit.
- Add a structured log line per search with counts of each warning.

## Tests (must all pass before you finish)
Write pytest tests with recorded LiteAPI fixtures (save real responses under `tests/fixtures/liteapi/`), including:
1. NU Hotel fixture: room 158.06 + included 22.54 + due 4.99 + 35.66 -> `total_stay == 221.25`, `per_night == 221.25`, label "incl. CA$40.65 due at property".
2. A rate with only included taxes -> `due_at_property == 0`, label "all taxes & fees included".
3. 1-night vs 3-night same hotel -> `due_at_property` scales ×3, `per_night` within 1 cent of `total_stay/3`.
4. Multi-room (2 rooms) -> per_night is per room per night.
5. Every description in the list above classifies without `unclassified_line`.
6. Due-at-property line in USD while display is CAD -> converted, currency recorded.
7. Search endpoint and hotel-rates endpoint return identical `price` objects for the same offer.
8. Property test: for random rate fixtures, `total_stay == charged_now + due_at_property` exactly (Decimal).
9. Frontend: a component/unit test that the card, room row and sidebar render the same number for the same rate, and show the due-at-property line when > 0.

## Verification against production
After deploying, run a script (`scripts/price_audit.py`) that calls our own `/booking/hotel-search` for NYC, Toronto, Halifax, Paris, Tokyo (1 night and 3 nights, 2 guests, 30 days out) and fails if, for any result:
- `per_night * nights * rooms` differs from `total_stay` by > 3%, or
- `label` says "included" while `due_at_property > 0`, or
- `market_gap` > 3% (report these; they need a decision on margin, not a code fix).
Print a table of failures. Zero failures in the first two checks is the definition of done.

## Constraints
- Do not change the LiteAPI margin/commission settings; report what margin we send and whether `charged_now` vs `suggestedSellingPrice` shows we are above market.
- Do not hide or drop rates to make tests pass.
- Keep commits small: (1) price model + tests, (2) endpoint migration, (3) frontend migration, (4) audit script.
- At the end, summarise: what changed, which fields were removed, audit results, and any hotel still failing the 3% rule with the reason.

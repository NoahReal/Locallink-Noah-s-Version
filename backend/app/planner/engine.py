"""Meal-plan engine: deterministic and explainable.

Pipeline: safety filter (with safe auto-substitution) -> price with live deals -> greedy assembly
that scores each candidate on its *marginal* basket cost (so reusing leftover pack quantities is
rewarded automatically) -> budget fit -> day assignment -> human-readable reasons.

The engine works on a plain in-memory `Catalog`, so it is easy to unit-test without a database.
"""
from __future__ import annotations

import math
from dataclasses import dataclass, field, replace

DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]


@dataclass
class P:  # product view
    id: int
    key: str
    name: str
    swap_group: str
    price: float  # regular shelf price at this store
    origin: str
    aisle: str
    perishable: bool
    allergens: set[str]
    diets: set[str]
    reviewed: bool  # every tag on this product has been human-verified
    in_stock: bool = True
    push: float = 0.0  # store objective 0..1 (overstock / teammate flag)
    deal_price: float | None = None
    deal_type: str | None = None
    deal_id: int | None = None
    scene_points: int = 0
    brand: str = ""

    @property
    def unit_price(self) -> float:
        return self.deal_price if self.deal_price is not None else self.price


@dataclass
class R:  # recipe view
    id: int
    key: str
    title: str
    cuisine: str
    protein: str
    cook_min: int
    difficulty: str
    kid_friendly: bool
    healthy: bool
    ingredients: list[tuple[int, float]]  # (product_id, packs for 4 servings)
    meal: str = "dinner"  # dinner | breakfast | lunch | snack
    tags: frozenset = frozenset()  # cuisine plus taste tags (app/tastes.py)


@dataclass
class Profile:
    adults: int = 2
    kids: int = 0
    budget: float = 150
    flex_pct: float = 0
    price_sensitivity: str = "balanced"
    allergens: set[str] = field(default_factory=set)
    diets: set[str] = field(default_factory=set)
    cuisines: set[str] = field(default_factory=set)
    dislikes: set[str] = field(default_factory=set)
    max_cook_min: int = 45
    skill: str = "comfortable"
    dinners: int = 5
    lunch_leftovers: bool = False
    prefer_local: bool = False
    prefer_points: bool = False
    reduce_waste: bool = True
    kid_friendly: bool = False
    healthy: bool = False
    pantry: set[str] = field(default_factory=set)  # product keys the household already has
    plan_breakfast: bool = False
    plan_lunch: bool = False
    plan_snacks: bool = False
    breakfasts: int = 7
    lunches: int = 5
    snacks: int = 7
    liked: set[int] = field(default_factory=set)  # recipe ids with a thumbs up
    disliked: set[int] = field(default_factory=set)
    never: set[int] = field(default_factory=set)  # "don't suggest this again"

    @property
    def eaters(self) -> float:
        return max(self.adults + 0.6 * self.kids, 1)

    @property
    def servings_factor(self) -> float:
        eaters = self.adults + 0.6 * self.kids
        return max(eaters, 1) / 4 * (1.5 if self.lunch_leftovers else 1.0)


@dataclass
class Catalog:
    products: dict[int, P]
    recipes: dict[int, R]


@dataclass
class ResolvedRecipe:
    recipe: R
    lines: list[tuple[P, float]]  # (product actually used, packs scaled to household)
    swaps: list[tuple[P, P, str]]  # (original, substitute, why)
    pantry: list[P] = field(default_factory=list)  # used from the household's own pantry (not bought)


@dataclass
class PlannedMeal:
    day: int
    recipe: R
    lines: list[tuple[P, float]]
    cost: float
    regular_cost: float
    reasons: list[dict]
    locked: bool = False
    pantry: list[P] = field(default_factory=list)
    swaps: list[tuple[P, P, str]] = field(default_factory=list)
    slot: str = "dinner"
    covers: list[int] = field(default_factory=list)  # days a breakfast/lunch/snack recipe is used


@dataclass
class PlanResult:
    meals: list[PlannedMeal]
    basket: dict[int, float]  # product_id -> packs used (fractional)
    total_cost: float
    regular_cost: float
    est_points: int
    over_budget: bool
    budget: float
    excluded: dict[str, int]  # why recipes were filtered out (for transparency)
    extras: list[PlannedMeal] = field(default_factory=list)  # breakfast / lunch / snack rotations
    budgets: dict[str, float] = field(default_factory=dict)  # budget share per meal type


SKILL_RANK = {"beginner": 0, "comfortable": 1, "confident": 2}
DIFF_RANK = {"easy": 0, "comfortable": 1, "confident": 2}

WEIGHTS = {
    #             cost  deal  reuse markdown local points store cuisine kid healthy
    "save_max": (3.0, 1.6, 1.3, 1.2, 0.4, 0.4, 0.5, 0.4, 0.5, 0.3),
    "balanced": (1.8, 1.0, 1.0, 1.0, 0.6, 0.5, 0.5, 0.7, 0.6, 0.5),
    "quality":  (0.8, 0.5, 0.7, 0.6, 0.8, 0.4, 0.4, 1.0, 0.6, 0.9),
}
STORE_WEIGHT_CAP = 0.6  # fairness: the store's objective can never outweigh the shopper's savings


# ---------------------------------------------------------------- safety
def product_ok(p: P, prof: Profile) -> tuple[bool, str]:
    if prof.allergens:
        if not p.reviewed:
            return False, "awaiting allergen review"
        hit = p.allergens & prof.allergens
        if hit:
            return False, f"contains {', '.join(sorted(hit))}"
    if prof.diets:
        if not p.reviewed:
            return False, "awaiting diet review"
        missing = prof.diets - p.diets
        if missing:
            return False, f"not {', '.join(sorted(missing))}"
    name = p.name.lower()
    for d in prof.dislikes:
        if d and (d in name or d in p.key):
            return False, f"you skip {d}"
    if not p.in_stock:
        return False, "out of stock at your store"
    return True, ""


def substitutes(p: P, cat: Catalog, prof: Profile) -> list[P]:
    """Safe, in-stock alternatives from the same swap group, cheapest first."""
    out = [
        q for q in cat.products.values()
        if q.swap_group == p.swap_group and q.id != p.id and product_ok(q, prof)[0]
    ]
    # cheapest first; on a price tie prefer Sobeys' own Compliments label
    return sorted(out, key=lambda q: (round(q.unit_price, 2), q.brand != "Compliments"))


def resolve(recipe: R, cat: Catalog, prof: Profile, scale: float | None = None) -> tuple[ResolvedRecipe | None, str]:
    """scale: multiplier on the 4-serving pack amounts (defaults to one dinner for this household)."""
    factor = prof.servings_factor if scale is None else scale
    if recipe.id in prof.never:
        return None, "you asked not to see it again"
    if recipe.cook_min > prof.max_cook_min:
        return None, "too long to cook"
    if DIFF_RANK.get(recipe.difficulty, 0) > SKILL_RANK.get(prof.skill, 1):
        return None, "above chosen skill level"
    lines, swaps, pantry = [], [], []
    for pid, packs in recipe.ingredients:
        p = cat.products[pid]
        if p.key in prof.pantry:
            # only count the pantry copy if that product is itself safe for this household
            pok, pwhy = product_ok(p, prof)
            if pok or pwhy == "out of stock at your store":
                pantry.append(p)
                continue
        ok, why = product_ok(p, prof)
        if not ok:
            subs = substitutes(p, cat, prof)
            if not subs:
                return None, why
            lines.append((subs[0], packs * factor))
            swaps.append((p, subs[0], why))
        else:
            lines.append((p, packs * factor))
    return ResolvedRecipe(recipe, lines, swaps, pantry), ""


# ---------------------------------------------------------------- pricing
def basket_cost(basket: dict[int, float], cat: Catalog, regular: bool = False) -> float:
    total = 0.0
    for pid, packs in basket.items():
        p = cat.products[pid]
        n = math.ceil(packs - 1e-6)
        total += n * (p.price if regular else p.unit_price)
    return round(total, 2)


def add_lines(basket: dict[int, float], lines) -> dict[int, float]:
    nb = dict(basket)
    for p, packs in lines:
        nb[p.id] = nb.get(p.id, 0) + packs
    return nb


def standalone_cost(rr: ResolvedRecipe, cat: Catalog) -> float:
    return basket_cost(add_lines({}, rr.lines), cat)


def portion_cost(rr: ResolvedRecipe, regular: bool = False) -> float:
    """Cost of what the meal actually uses (fractional packs): what we show per meal."""
    return round(sum((p.price if regular else p.unit_price) * packs for p, packs in rr.lines), 2)


# ---------------------------------------------------------------- scoring
def score(rr: ResolvedRecipe, basket: dict[int, float], cat: Catalog, prof: Profile,
          chosen: list[ResolvedRecipe], per_meal_budget: float) -> tuple[float, dict]:
    w = WEIGHTS.get(prof.price_sensitivity, WEIGHTS["balanced"])
    before = basket_cost(basket, cat)
    after = basket_cost(add_lines(basket, rr.lines), cat)
    marginal = after - before
    alone = max(standalone_cost(rr, cat), 0.01)
    reg_portion = max(portion_cost(rr, regular=True), 0.01)
    deal_share = max(0.0, (reg_portion - portion_cost(rr)) / reg_portion)
    reuse = max(0.0, min(1.0, 1 - marginal / alone)) if basket else 0.0
    markdown = 1.0 if any(p.deal_type == "markdown" for p, _ in rr.lines) else 0.0
    total_packs = sum(pk for _, pk in rr.lines) or 1
    local = sum(pk * (1.0 if p.origin == "local_atlantic" else 0.4 if p.origin == "canadian" else 0)
                for p, pk in rr.lines) / total_packs
    points = min(1.0, sum(p.scene_points for p, _ in rr.lines) / 400)
    store = sum(pk * p.push for p, pk in rr.lines) / total_packs
    cuisine = (1.0 if (rr.recipe.tags or {rr.recipe.cuisine}) & prof.cuisines else 0.0) if prof.cuisines else 0.5
    kid = 1.0 if (prof.kids and rr.recipe.kid_friendly) else 0.0
    healthy = 1.0 if rr.recipe.healthy else 0.0

    cost_norm = marginal / max(per_meal_budget, 1)
    s = (
        -w[0] * cost_norm
        + w[1] * deal_share
        + w[2] * reuse * (1.3 if prof.reduce_waste else 1.0)
        + w[3] * markdown
        + w[4] * local * (2.0 if prof.prefer_local else 0.5)
        + w[5] * points * (2.0 if prof.prefer_points else 0.3)
        + min(w[6], STORE_WEIGHT_CAP) * store
        + w[7] * cuisine
        + w[8] * kid * (1.5 if prof.kid_friendly else 1.0)
        + w[9] * healthy * (1.5 if prof.healthy else 0.5)
    )
    # variety
    s += 0.9 if rr.recipe.id in prof.liked else 0.0
    s -= 1.4 if rr.recipe.id in prof.disliked else 0.0
    s -= 0.9 * sum(1 for c in chosen if c.recipe.protein == rr.recipe.protein)
    s -= 0.35 * sum(1 for c in chosen if c.recipe.cuisine == rr.recipe.cuisine)
    return s, {
        "marginal": marginal, "deal_share": deal_share, "reuse": reuse, "markdown": markdown,
        "local": local, "store": store, "cuisine": cuisine,
    }


# ---------------------------------------------------------------- reasons
def explain(rr: ResolvedRecipe, feats: dict, prof: Profile, earlier: dict[int, str]) -> list[dict]:
    """Structured reasons: {kind, text}. The UI draws an icon per kind (no emoji in data)."""
    out: list[dict] = []

    def add(kind: str, text: str) -> None:
        out.append({"kind": kind, "text": text})

    deals = sorted(
        [p for p, _ in rr.lines if p.deal_price is not None],
        key=lambda p: (p.price - p.unit_price), reverse=True,
    )
    for p in deals[:2]:
        pct = round((1 - p.unit_price / p.price) * 100)
        kind, label = {"markdown": ("markdown", "Enjoy Tonight"), "scene_plus": ("scene_plus", "Scene+"),
                       "flyer": ("flyer", "Flyer")}.get(p.deal_type, ("flyer", "Deal"))
        add(kind, f"{label}: {p.name} {pct}% off (${p.unit_price:.2f})")
    pts = [p for p, _ in rr.lines if p.scene_points and p.deal_price is None]
    if pts and len(deals) < 2:
        add("points", f"Scene+: {pts[0].scene_points} bonus points on {pts[0].name}")
    if rr.pantry:
        add("pantry", f"From your pantry: {', '.join(p.name for p in rr.pantry[:3])}")
    reused = [earlier[p.id] for p, _ in rr.lines if p.id in earlier]
    if reused:
        add("reuse", f"Uses up leftovers: {', '.join(sorted(set(reused))[:2])}")
    for orig, sub, why in rr.swaps[:2]:
        add("swap", f"Swapped {orig.name} for {sub.name} ({why})")
    local = [p.name for p, _ in rr.lines if p.origin == "local_atlantic"]
    if local and (prof.prefer_local or len(local) >= 2):
        add("local", f"{len(local)} Atlantic-grown or made: {', '.join(local[:2])}")
    if prof.cuisines:
        from ..tastes import is_cuisine, label
        hits = sorted((rr.recipe.tags or {rr.recipe.cuisine}) & prof.cuisines, key=lambda x: (not is_cuisine(x), x))
        if hits and is_cuisine(hits[0]):
            add("taste", f"You said you love {label(hits[0])} food")
        elif hits:
            add("taste", f"One of your picks: {label(hits[0])}")
    if rr.recipe.id in prof.liked:
        add("taste", "You gave this one a thumbs up")
    if prof.kids and rr.recipe.kid_friendly:
        add("kids", "Kid-approved")
    if feats.get("store", 0) >= 0.35:
        add("store", "Store pick: helps your store sell fresh stock before it goes to waste")
    add("time", f"Ready in {rr.recipe.cook_min} min")
    if prof.allergens:
        add("safety", f"Checked against: {', '.join(sorted(a.replace('_', ' ') for a in prof.allergens))}")
    return out


# ---------------------------------------------------------------- assembly
def build_plan(cat: Catalog, prof: Profile, locked: dict[int, int] | None = None,
               anchors: set[int] | None = None, exclude: set[int] | None = None) -> PlanResult:
    """locked: {day: recipe_id}; anchors: product ids the shopper pinned from the deals page."""
    locked = locked or {}
    anchors = anchors or set()
    exclude = exclude or set()
    n = max(1, min(7, prof.dinners))
    cap = prof.budget * (1 + prof.flex_pct / 100)
    per_meal = cap / n

    excluded: dict[str, int] = {}
    pool: dict[int, ResolvedRecipe] = {}
    for r in cat.recipes.values():
        if r.meal != "dinner":
            continue
        rr, why = resolve(r, cat, prof)
        if rr is None:
            excluded[why] = excluded.get(why, 0) + 1
        elif r.id not in exclude or r.id in locked.values():
            pool[r.id] = rr

    chosen: list[tuple[ResolvedRecipe, dict, int | None]] = []
    basket: dict[int, float] = {}
    for day, rid in sorted(locked.items()):
        if rid in pool:
            rr = pool.pop(rid)
            _, feats = score(rr, basket, cat, prof, [c[0] for c in chosen], per_meal)
            basket = add_lines(basket, rr.lines)
            chosen.append((rr, feats, day))

    over = False
    while len(chosen) < n and pool:
        slots_left = n - len(chosen)
        cur = basket_cost(basket, cat)
        cheapest = min(standalone_cost(rr, cat) for rr in pool.values())
        best, best_s, best_f = None, -1e9, {}
        fallback, fallback_cost = None, 1e9
        for rr in pool.values():
            s, f = score(rr, basket, cat, prof, [c[0] for c in chosen], per_meal)
            if anchors & {p.id for p, _ in rr.lines}:
                s += 1.5
            if f["marginal"] < fallback_cost:
                fallback, fallback_cost = rr, f["marginal"]
            if cur + f["marginal"] + (slots_left - 1) * cheapest * 0.85 > cap:
                continue
            if s > best_s:
                best, best_s, best_f = rr, s, f
        if best is None:  # nothing fits: take the cheapest and be honest about it
            over = True
            best = fallback
            _, best_f = score(best, basket, cat, prof, [c[0] for c in chosen], per_meal)
        pool.pop(best.recipe.id)
        basket = add_lines(basket, best.lines)
        chosen.append((best, best_f, None))

    # day assignment: locked keep their day; markdowns & fresh fish go first (they expire)
    free_days = [d for d in range(n) if d not in locked]
    def urgency(item):
        rr = item[0]
        md = any(p.deal_type == "markdown" for p, _ in rr.lines)
        fish = rr.recipe.protein in ("fish", "shellfish")
        return (0 if md else 1, 0 if fish else 1)
    unplaced = sorted([c for c in chosen if c[2] is None], key=urgency)
    placed = [c for c in chosen if c[2] is not None]
    for c, d in zip(unplaced, free_days):
        placed.append((c[0], c[1], d))
    placed.sort(key=lambda c: c[2])

    meals: list[PlannedMeal] = []
    first_use: dict[int, str] = {}
    for rr, feats, day in placed:
        earlier = {pid: f"{name} from {DAY_NAMES[d]}" for pid, (name, d) in first_use.items()}  # type: ignore
        reasons = explain(rr, feats, prof, {k: v for k, v in earlier.items()})
        for p, _ in rr.lines:
            first_use.setdefault(p.id, (p.name.split(",")[0], day))  # type: ignore
        meals.append(PlannedMeal(
            day=day, recipe=rr.recipe, lines=rr.lines, cost=portion_cost(rr),
            regular_cost=portion_cost(rr, regular=True), reasons=reasons,
            locked=day in locked, pantry=rr.pantry, swaps=rr.swaps,
        ))

    total = basket_cost(basket, cat)
    regular = basket_cost(basket, cat, regular=True)
    points = int(total) + sum(
        cat.products[pid].scene_points * math.ceil(pk - 1e-6) for pid, pk in basket.items()
    )
    return PlanResult(meals, basket, total, regular, points, over or total > cap + 0.01, cap, excluded)


# ---------------------------------------------------------------- breakfast / lunch / snacks
SHARES = {"dinner": 0.55, "lunch": 0.22, "breakfast": 0.15, "snack": 0.08}
SLOT_DAYS = {"breakfast": list(range(7)), "lunch": list(range(5)), "snack": list(range(7))}
DEFAULT_COUNT = {"breakfast": 7, "lunch": 5, "snack": 7}
# order days are filled in: lunches prefer weekdays; the others spread across the week
DAY_PREFERENCE = {"breakfast": [0, 3, 5, 1, 4, 6, 2], "lunch": [0, 2, 4, 1, 3, 5, 6], "snack": [0, 3, 5, 1, 4, 6, 2]}


def slot_count(prof, slot: str) -> int:
    return max(0, min(7, int({"breakfast": prof.breakfasts, "lunch": prof.lunches, "snack": prof.snacks}[slot])))


def slot_days(prof, slot: str) -> list[int]:
    return sorted(DAY_PREFERENCE[slot][:slot_count(prof, slot)])


def slot_share(slot: str, count: int) -> float:
    """Budget weight for a meal type, scaled by how many days it's planned."""
    return SHARES[slot] * (1 if slot == "dinner" else count / DEFAULT_COUNT[slot])
SLOT_RECIPES = {"breakfast": 2, "lunch": 2, "snack": 3}
SLOT_ORDER = ["breakfast", "lunch", "snack"]


def _day_list(days: list[int]) -> str:
    names = [DAY_NAMES[d][:3] for d in days]
    return ", ".join(names[:-1]) + f" and {names[-1]}" if len(names) > 1 else names[0]


def plan_slot(cat: Catalog, prof: Profile, slot: str, basket: dict[int, float], budget: float,
              exclude: set[int] | None = None) -> list[PlannedMeal]:
    """Pick a small rotation of recipes for one meal type; mutates `basket` with what they need."""
    exclude = exclude or set()
    week = slot_days(prof, slot)
    if not week:
        return []
    n = min(SLOT_RECIPES[slot], len(week))
    groups = [week[i::n] for i in range(n)]
    candidates = [r for r in cat.recipes.values() if r.meal == slot and r.id not in exclude]
    chosen: list[ResolvedRecipe] = []
    out: list[PlannedMeal] = []
    spent = 0.0
    for gi, days in enumerate(groups):
        scale = prof.eaters / 4 * len(days)
        best, best_s, best_f, fallback, fallback_cost = None, -1e9, {}, None, 1e9
        for r in candidates:
            if any(c.recipe.id == r.id for c in chosen):
                continue
            rr, _ = resolve(r, cat, prof, scale=scale)
            if not rr:
                continue
            s, f = score(rr, basket, cat, prof, chosen, budget / n)
            if f["marginal"] < fallback_cost:
                fallback, fallback_cost, fb_f = rr, f["marginal"], f
            remaining_groups = n - gi - 1
            if spent + f["marginal"] > budget * (1 + prof.flex_pct / 100) * (1 if remaining_groups == 0 else 0.9):
                continue
            if s > best_s:
                best, best_s, best_f = rr, s, f
        if best is None:
            if fallback is None:
                break
            best, best_f = fallback, fb_f
        spent += best_f["marginal"]
        for p, pk in best.lines:
            basket[p.id] = basket.get(p.id, 0) + pk
        chosen.append(best)
        reasons = [{"kind": "time", "text": f"On {_day_list(days)}"}] + [
            x for x in explain(best, best_f, prof, {}) if x["kind"] != "time"]
        out.append(PlannedMeal(day=days[0], recipe=best.recipe, lines=best.lines, cost=portion_cost(best),
                               regular_cost=portion_cost(best, regular=True), reasons=reasons,
                               pantry=best.pantry, swaps=best.swaps, slot=slot, covers=days))
    return out


def build_week(cat: Catalog, prof: Profile, locked: dict[int, int] | None = None,
               anchors: set[int] | None = None, exclude: set[int] | None = None) -> PlanResult:
    """Dinners plus any breakfast / lunch / snack rotations, all inside one weekly budget."""
    slots = [s for s, on in (("breakfast", prof.plan_breakfast),
                             ("lunch", prof.plan_lunch and not prof.lunch_leftovers),
                             ("snack", prof.plan_snacks)) if on and slot_count(prof, s) > 0]
    weights = {k: slot_share(k, slot_count(prof, k) if k != "dinner" else 0) for k in ["dinner", *slots]}
    total_share = sum(weights.values())
    budgets = {k: round(prof.budget * w / total_share, 2) for k, w in weights.items()}
    res = build_plan(cat, replace(prof, budget=budgets["dinner"]), locked=locked, anchors=anchors, exclude=exclude)
    basket = dict(res.basket)
    for slot in slots:
        res.extras += plan_slot(cat, prof, slot, basket, budgets[slot], exclude=exclude)
    cap = prof.budget * (1 + prof.flex_pct / 100)
    res.basket = basket
    res.total_cost = basket_cost(basket, cat)
    res.regular_cost = basket_cost(basket, cat, regular=True)
    res.est_points = int(res.total_cost) + sum(
        cat.products[pid].scene_points * math.ceil(pk - 1e-6) for pid, pk in basket.items())
    res.budget = prof.budget  # the number the household gave us; flex is only planning headroom
    res.over_budget = res.total_cost > cap + 0.01
    res.budgets = budgets
    return res

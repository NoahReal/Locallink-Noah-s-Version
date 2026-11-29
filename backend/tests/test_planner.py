"""Engine rules: allergen safety, safe substitution, budget honesty, leftovers reuse, locks."""
from app.planner.engine import P, R, Catalog, Profile, build_plan, product_ok


def prod(i, key, price, group=None, allergens=(), diets=("vegan", "vegetarian", "pescatarian", "halal", "no_pork"),
         reviewed=True, in_stock=True, deal=None, origin="canadian"):
    return P(i, key, key.title(), group or key, price, origin, "A1", False, set(allergens), set(diets),
             reviewed, in_stock, deal_price=deal, deal_type="flyer" if deal else None)


def catalog():
    ps = [
        prod(1, "noodles", 3.0), prod(2, "peanut_butter", 6.0, "nut_butter", allergens=["peanut"]),
        prod(3, "sunflower_butter", 7.0, "nut_butter"), prod(4, "rice", 5.0), prod(5, "broccoli", 3.0, deal=2.0),
        prod(6, "chicken", 12.0, diets=("no_pork", "halal")), prod(7, "curry_paste", 3.0, reviewed=False),
        prod(8, "tofu", 3.0, allergens=["soy"]), prod(9, "lentils", 4.0),
    ]
    rs = [
        R(1, "peanut_noodles", "Peanut Noodles", "asian", "veg", 20, "easy", True, False, [(1, 1), (2, .1), (5, .5)]),
        R(2, "chicken_rice", "Chicken & Rice", "canadian", "chicken", 30, "easy", True, True, [(6, 1), (4, .3), (5, .5)]),
        R(3, "curry", "Curry", "indian", "legume", 30, "easy", False, True, [(9, .4), (7, .5), (4, .3)]),
        R(4, "tofu_bowl", "Tofu Bowl", "asian", "tofu", 20, "easy", False, True, [(8, 1), (4, .3), (5, .5)]),
        R(5, "lentil_rice", "Lentil Rice", "indian", "legume2", 25, "easy", True, True, [(9, .4), (4, .3)]),
    ]
    return Catalog({p.id: p for p in ps}, {r.id: r for r in rs})


def lines_of(result):
    return {p.key for m in result.meals for p, _ in m.lines}


def test_peanut_allergy_never_gets_peanut_and_is_swapped_safely():
    r = build_plan(catalog(), Profile(allergens={"peanut"}, dinners=4, budget=200))
    assert "peanut_butter" not in lines_of(r)
    noodles = next(m for m in r.meals if m.recipe.key == "peanut_noodles")
    assert any(x["kind"] == "swap" and "Sunflower_Butter" in x["text"] for x in noodles.reasons)


def test_unreviewed_products_excluded_for_allergic_households_only():
    cat = catalog()
    ok, why = product_ok(cat.products[7], Profile(allergens={"milk"}))
    assert not ok and "review" in why
    assert product_ok(cat.products[7], Profile())[0]


def test_diet_filter_vegetarian_drops_chicken():
    r = build_plan(catalog(), Profile(diets={"vegetarian"}, dinners=5, budget=500))
    assert "chicken" not in lines_of(r)


def test_budget_respected_or_flagged_honestly():
    r = build_plan(catalog(), Profile(dinners=3, budget=10))
    assert r.over_budget is True  # impossible budget: we say so instead of hiding it
    r2 = build_plan(catalog(), Profile(dinners=3, budget=300))
    assert r2.total_cost <= 300 and not r2.over_budget


def test_deal_prices_used_and_savings_positive():
    r = build_plan(catalog(), Profile(dinners=3, budget=300))
    assert r.regular_cost >= r.total_cost


def test_locked_meal_kept_on_its_day():
    r = build_plan(catalog(), Profile(dinners=3, budget=300), locked={2: 5})
    assert next(m for m in r.meals if m.day == 2).recipe.key == "lentil_rice"


def test_out_of_stock_swaps_or_excludes():
    cat = catalog()
    cat.products[2].in_stock = False
    r = build_plan(cat, Profile(dinners=5, budget=500))
    assert "peanut_butter" not in lines_of(r)


def test_pantry_items_not_bought():
    r = build_plan(catalog(), Profile(dinners=4, budget=300, pantry={"rice"}))
    assert 4 not in r.basket  # rice (id 4) comes from the pantry, so it's not on the shopping list
    assert any(any(p.key == "rice" for p in m.pantry) for m in r.meals)

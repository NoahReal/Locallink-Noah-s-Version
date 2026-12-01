"""Taste options for setup question 6 ("What does your family love to eat?").

The nine base cuisines come straight from each recipe's cuisine. The extra options are tags matched to real
recipes by simple rules on the recipe key, title and protein, so every option a shopper can pick changes
which meals get planned. A recipe can carry several tags (pork souvlaki is Greek and BBQ & grill).
"""
from __future__ import annotations

import re

# key -> (English label, group); base cuisines first, then extra cuisines, then kinds of meals
EXTRA = {
    "greek": ("Greek", "cuisine"),
    "thai": ("Thai-inspired", "cuisine"),
    "chinese": ("Chinese-style", "cuisine"),
    "pasta": ("Pasta night", "meal"),
    "soups_stews": ("Soups & stews", "meal"),
    "tacos": ("Taco & burrito night", "meal"),
    "bbq_grill": ("BBQ & grill", "meal"),
    "one_pan": ("Sheet-pan & one-pot", "meal"),
    "bowls": ("Rice & grain bowls", "meal"),
    "breakfast_dinner": ("Breakfast for dinner", "meal"),
    "meatless": ("Meatless favourites", "meal"),
    "spicy": ("A bit spicy", "meal"),
    "seafood_night": ("Fish & seafood", "meal"),
}

RULES = {  # tag -> regexes tried against "key title" (lower case)
    "greek": [r"souvlaki", r"greek", r"tzatziki"],
    "thai": [r"satay", r"peanut_noodles", r"red curry", r"rice_noodle", r"pad thai"],
    "chinese": [r"fried_rice", r"stir.?fry", r"beef_broccoli", r"honey_garlic", r"egg_noodle", r"ginger_turkey"],
    "pasta": [r"spaghetti", r"penne", r"pasta", r"lasagna", r"mac_and_cheese", r"linguine", r"stroganoff", r"minestrone"],
    "soups_stews": [r"soup", r"stew", r"chowder", r"chili", r"minestrone", r"\bdal\b", r"_dal", r"curry"],
    "tacos": [r"taco", r"burrito", r"quesadilla", r"enchilada", r"fajita", r"carnitas", r"huevos"],
    "bbq_grill": [r"burger", r"bbq", r"steak", r"souvlaki", r"sloppy", r"drumstick"],
    "one_pan": [r"sheet.?pan", r"skillet", r"one.?pan", r"fajita", r"sausage_peppers", r"frittata", r"shakshuka", r"pot_pie", r"risotto"],
    "bowls": [r"bowl"],
    "breakfast_dinner": [r"breakfast_for_dinner", r"frittata", r"shakshuka", r"huevos"],
    "spicy": [r"jerk", r"curry", r"chili", r"chana", r"tikka", r"korean", r"shakshuka", r"satay", r"masala", r"shawarma", r"enchilada"],
}
MEATLESS = {"vegetarian", "legume", "tofu", "egg", "dairy"}
SEAFOOD = {"fish", "shellfish"}


def tags_for(key: str, title: str, cuisine: str, protein: str, meal: str = "dinner") -> frozenset[str]:
    text = f"{key} {title}".lower()
    tags = {cuisine}
    for tag, pats in RULES.items():
        if any(re.search(p, text) for p in pats):
            tags.add(tag)
    if protein in MEATLESS and meal == "dinner":
        tags.add("meatless")
    if protein in SEAFOOD:
        tags.add("seafood_night")
    if "breakfast_dinner" in tags and meal != "dinner":
        tags.discard("breakfast_dinner")
    return frozenset(tags)


def label(tag: str) -> str:
    return EXTRA[tag][0] if tag in EXTRA else tag.replace("_", " ").title()


def is_cuisine(tag: str) -> bool:
    return tag not in EXTRA or EXTRA[tag][1] == "cuisine"

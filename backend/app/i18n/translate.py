"""French at the edge of the API.

The planner and database work in English. When the browser asks for French (header X-Lang: fr), every
JSON response is walked once and recipe titles, steps, product names, pack sizes, plan reasons and the
weekly note are swapped for French. English responses are never touched.
"""
from __future__ import annotations

import re
from functools import lru_cache

from .products_fr import PRODUCTS_FR
from .recipes_fr import RECIPES_FR

ALLERGENS = {"peanut": "arachides", "tree nut": "noix", "milk": "lait", "egg": "œufs", "gluten": "gluten",
             "soy": "soja", "fish": "poisson", "shellfish": "crustacés et mollusques", "sesame": "sésame",
             "mustard": "moutarde"}
DIETS = {"vegetarian": "végétarien", "vegan": "végétalien", "pescatarian": "pescétarien", "halal": "halal",
         "no_pork": "sans porc", "no pork": "sans porc"}
PICKS = {"Pasta night": "soirée pâtes", "Soups & stews": "soupes et ragoûts", "Taco & burrito night": "soirée tacos et burritos",
         "BBQ & grill": "BBQ et grillades", "Sheet-pan & one-pot": "plaque et chaudron", "Rice & grain bowls": "bols de riz et de céréales",
         "Breakfast for dinner": "déjeuner pour souper", "Meatless favourites": "plats sans viande", "A bit spicy": "un peu épicé",
         "Fish & seafood": "poisson et fruits de mer"}
CUISINES = {"Greek": "grecque", "Thai-inspired": "d'inspiration thaïe", "Chinese-style": "de style chinois", "American": "américaine", "Asian": "asiatique", "Canadian": "canadienne", "Indian": "indienne",
            "Italian": "italienne", "Maritime": "des Maritimes", "Mediterranean": "méditerranéenne",
            "Mexican": "mexicaine", "Middle Eastern": "moyen-orientale"}
DAYS = {"Mon": "lun.", "Tue": "mar.", "Wed": "mer.", "Thu": "jeu.", "Fri": "ven.", "Sat": "sam.", "Sun": "dim.",
        "Monday": "lundi", "Tuesday": "mardi", "Wednesday": "mercredi", "Thursday": "jeudi", "Friday": "vendredi",
        "Saturday": "samedi", "Sunday": "dimanche"}
DEAL_LABELS = {"Enjoy Tonight": "À savourer ce soir", "Scene+": "Scène+", "Flyer": "Circulaire", "Deal": "Aubaine"}
FIXED = {
    "You gave this one a thumbs up": "Vous avez aimé ce plat",
    "Kid-approved": "Approuvé par les enfants",
    "Store pick: helps your store sell fresh stock before it goes to waste":
        "Choix du magasin : aide votre magasin à écouler ses produits frais avant qu'ils soient gaspillés",
    "awaiting allergen review": "vérification des allergènes en attente",
    "awaiting diet review": "vérification du régime en attente",
    "out of stock at your store": "en rupture de stock à votre magasin",
    "Every ingredient is bought in the smallest pack that works.":
        "Chaque ingrédient est acheté dans le plus petit format qui convient.",
    "Tip: cook a double batch of rice early in the week and use it again in a later dinner.":
        "Astuce : faites cuire une double portion de riz en début de semaine et réutilisez-la pour un autre souper.",
    "Tip: wash and chop your vegetables when you get home so weeknight dinners go faster.":
        "Astuce : lavez et coupez vos légumes en rentrant pour que les soupers de semaine aillent plus vite.",
}


# ---------------------------------------------------------------- names
@lru_cache(maxsize=1)
def _names() -> tuple[dict[str, str], dict[str, str], re.Pattern | None]:
    """English product name / recipe title -> French, from the database (keys are stable)."""
    from sqlmodel import Session, select

    from ..db import engine
    from ..models import Product, Recipe
    prod, rec = {}, {}
    with Session(engine) as s:
        for p in s.exec(select(Product)).all():
            if p.key in PRODUCTS_FR:
                prod[p.name] = PRODUCTS_FR[p.key]
        for r in s.exec(select(Recipe)).all():
            if r.key in RECIPES_FR:
                rec[r.title] = RECIPES_FR[r.key][0]
    both = {**prod, **rec}
    pat = re.compile("|".join(re.escape(n) for n in sorted(both, key=len, reverse=True))) if both else None
    return prod, rec, pat


def reset_cache() -> None:
    _names.cache_clear()


def money(text: str) -> str:
    """$1,234.50 -> 1 234,50 $ (French Canadian)."""
    def fix(m):
        return f"{m.group(1).replace(',', chr(160))},{m.group(2)} $"
    return re.sub(r"\$([\d,]+)\.(\d{2})", fix, text)


def names(text: str) -> str:
    prod, rec, pat = _names()
    if not pat:
        return text
    both = {**prod, **rec}
    return pat.sub(lambda m: both[m.group(0)], text)


def _list(text: str, table: dict[str, str]) -> str:
    return ", ".join(table.get(w.strip(), w.strip()) for w in text.split(","))


def _days(text: str) -> str:
    return re.sub(r"\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun)(day|sday|nesday|rsday|urday)?\b",
                  lambda m: DAYS.get(m.group(0), DAYS.get(m.group(1), m.group(0))), text).replace(" and ", " et ")


def pack(label: str) -> str:
    fixed = {"bunch": "la botte", "dozen": "la douzaine", "each": "l'unité"}
    if label in fixed:
        return fixed[label]
    out = re.sub(r"(\d)\.(\d)", r"\1,\2", label)
    if m := re.fullmatch(r"(.+) (bag|can|bunch)", out):
        size = m.group(1).replace("~", "environ ")
        noun = {"bag": "sac", "can": "conserve", "bunch": "botte"}[m.group(2)]
        return f"{noun} {'d' + chr(39) if size.startswith('environ') else 'de '}{size}"
    if m := re.fullmatch(r"(\d+) pack", out):
        return f"paquet de {m.group(1)}"
    if m := re.fullmatch(r"each \((.+)\)", out):
        return f"l'unité ({m.group(1)})"
    return out.replace(" bulbs", " bulbes")


def why(text: str) -> str:
    """product_ok() reasons."""
    if text in FIXED:
        return FIXED[text]
    if m := re.fullmatch(r"contains (.+)", text):
        return "contient : " + _list(m.group(1), ALLERGENS)
    if m := re.fullmatch(r"not (.+)", text):
        return "ne convient pas : " + _list(m.group(1), DIETS)
    if m := re.fullmatch(r"you skip (.+)", text):
        return f"vous évitez : {m.group(1)}"
    return text


def reason(text: str) -> str:
    if text in FIXED:
        return FIXED[text]
    if m := re.fullmatch(r"(Enjoy Tonight|Scene\+|Flyer|Deal): (.+) (\d+)% off \((\$[\d.,]+)\)", text):
        return f"{DEAL_LABELS[m.group(1)]} : {names(m.group(2))}, {m.group(3)} % de rabais ({money(m.group(4))})"
    if m := re.fullmatch(r"Scene\+: (\d+) bonus points on (.+)", text):
        return f"Scène+ : {m.group(1)} points en prime sur {names(m.group(2))}"
    if m := re.fullmatch(r"From your pantry: (.+)", text):
        return f"Tiré de votre garde-manger : {names(m.group(1))}"
    if m := re.fullmatch(r"Uses up leftovers: (.+)", text):
        return f"Utilise les restes : {names(m.group(1))}"
    if m := re.fullmatch(r"Swapped (.+) for (.+) \((.+)\)", text):
        return f"{names(m.group(2))} remplace {names(m.group(1))} ({why(m.group(3))})"
    if m := re.fullmatch(r"(\d+) Atlantic-grown or made: (.+)", text):
        return f"{m.group(1)} produit{'s' if m.group(1) != '1' else ''} de l'Atlantique : {names(m.group(2))}"
    if m := re.fullmatch(r"You said you love (.+) food", text):
        return f"Vous avez dit aimer la cuisine {CUISINES.get(m.group(1), m.group(1).lower())}"
    if m := re.fullmatch(r"One of your picks: (.+)", text):
        return f"Un de vos choix : {PICKS.get(m.group(1), m.group(1))}"
    if m := re.fullmatch(r"Ready in (\d+) min", text):
        return f"Prêt en {m.group(1)} min"
    if m := re.fullmatch(r"Checked against: (.+)", text):
        return "Vérifié pour : " + _list(m.group(1), ALLERGENS)
    if m := re.fullmatch(r"On (.+)", text):
        return "Le " + _days(m.group(1))
    return money(names(text))


def summary(text: str) -> str:
    out = []
    for line in text.split("\n"):
        sents = re.split(r"(?<=\.) ", line)
        out.append(" ".join(_sentence(s) for s in sents))
    return "\n".join(out)


def _sentence(s: str) -> str:
    if s in FIXED:
        return FIXED[s]
    if m := re.fullmatch(r"(\d+) dinners for (\$[\d.,]+), saving (\$[\d.,]+) on this week's deals with (\$[\d.,]+) of budget to spare\.", s):
        n = int(m.group(1))
        return (f"{n} souper{'s' if n > 1 else ''} pour {money(m.group(2))}, avec une économie de {money(m.group(3))} "
                f"grâce aux aubaines de la semaine et {money(m.group(4))} de marge dans votre budget.")
    if m := re.fullmatch(r"(\d+) dinners for (\$[\d.,]+), saving (\$[\d.,]+) on this week's deals, about (\$[\d.,]+) over your budget\.", s):
        n = int(m.group(1))
        return (f"{n} souper{'s' if n > 1 else ''} pour {money(m.group(2))}, avec une économie de {money(m.group(3))} "
                f"grâce aux aubaines de la semaine, soit environ {money(m.group(4))} de plus que votre budget.")
    if m := re.fullmatch(r"(\w+)'s (.+) uses a same-day markdown, so it's planned first\.", s):
        return f"Le plat de {DAYS.get(m.group(1), m.group(1))}, {names(m.group(2))}, profite d'un rabais du jour : il est donc prévu en premier."
    if m := re.fullmatch(r"You start the week with (.+)\.", s):
        return f"Vous commencez la semaine avec : {names(m.group(1))}."
    if m := re.fullmatch(r"(\d+) meals? reuses? ingredients you've already bought, so less ends up in the bin\.", s):
        n = int(m.group(1))
        return (f"{n} repas réutilise{'nt' if n > 1 else ''} des ingrédients déjà achetés : "
                "moins de nourriture finit à la poubelle.")
    return s


def swap(text: str) -> str:
    if m := re.fullmatch(r"(.+) swapped for (.+) \((.+)\)", text):
        return f"{names(m.group(2))} remplace {names(m.group(1))} ({why(m.group(3))})"
    if m := re.fullmatch(r"(.+) for (.+)", text):
        return f"{names(m.group(2))} au lieu de {names(m.group(1))}"
    return names(text)


# ---------------------------------------------------------------- walker
def to_french(data):
    """Return a French copy of an API JSON payload."""
    if isinstance(data, list):
        return [to_french(x) for x in data]
    if not isinstance(data, dict):
        return data
    out = {k: to_french(v) for k, v in data.items()}
    key = data.get("key")
    if key in RECIPES_FR and "title" in data:
        title, steps = RECIPES_FR[key]
        out["title"] = title
        if isinstance(data.get("steps"), list):
            out["steps"] = [s for s in steps.split("\n") if s.strip()]
        elif isinstance(data.get("steps"), str):
            out["steps"] = steps
    if key in PRODUCTS_FR and "name" in data:
        out["name"] = PRODUCTS_FR[key]
    if isinstance(data.get("pack_label"), str):
        out["pack_label"] = pack(data["pack_label"])
    if isinstance(data.get("swapped_from"), str):
        out["swapped_from"] = names(data["swapped_from"])
    for f in ("swap_reason", "why_not"):
        if isinstance(data.get(f), str):
            out[f] = why(data[f])
    if isinstance(data.get("kind"), str) and isinstance(data.get("text"), str) and set(data) <= {"kind", "text"}:
        out["text"] = reason(data["text"])
    if data.get("source") == "template" and isinstance(data.get("text"), str):
        out["text"] = summary(data["text"])
    if isinstance(data.get("swaps"), list) and all(isinstance(x, str) for x in data["swaps"]):
        out["swaps"] = [swap(x) for x in data["swaps"]]
    if "ok" in data and isinstance(data.get("why"), str):
        out["why"] = why(data["why"])
    if isinstance(data.get("ingredients"), list) and all(isinstance(x, str) for x in data["ingredients"]):
        out["ingredients"] = [names(x) for x in data["ingredients"]]
    return out

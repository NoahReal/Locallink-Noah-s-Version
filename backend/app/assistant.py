"""'Ask Family Table': a small assistant for the shopper.

Deterministic first: common requests (what's for dinner, swap a day, budget, allergy check, deals, tonight,
add breakfasts...) are handled by rules that call the same planner the site uses, so answers are exact and
work with no AI key, in English or French. Anything else goes to Claude when a credential is configured,
with only this household's plan facts as context. Allergy rulings always come from verified product data,
never from the model.
"""
from __future__ import annotations

import logging
import re
import unicodedata

import anthropic
from sqlmodel import Session, select

from .config import AI_ENABLED, AI_MODEL
from .models import Household, MealPlan, MealPlanItem, Product, ProductTag, Recipe, Store
from .planner.catalog import active_deals, generate_for_household, load_catalog, profile_of
from .planner.engine import DAY_NAMES, portion_cost, resolve
from .serialize import plan_json
from .assistant_kb import KnowledgeMixin

log = logging.getLogger(__name__)

DAYS = {  # day words -> index (English and French)
    "monday": 0, "mon": 0, "lundi": 0, "tuesday": 1, "tue": 1, "tues": 1, "mardi": 1,
    "wednesday": 2, "wed": 2, "mercredi": 2, "thursday": 3, "thu": 3, "thurs": 3, "jeudi": 3,
    "friday": 4, "fri": 4, "vendredi": 4, "saturday": 5, "sat": 5, "samedi": 5, "sunday": 6, "sun": 6, "dimanche": 6,
}
DAY_FR = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"]
SLOT_WORDS = {"breakfast": ("breakfast", "dejeuner", "petit-dejeuner", "petit dejeuner"),
              "lunch": ("lunch", "diner du midi", "dîner du midi", "boite a lunch", "midi"),
              "snack": ("snack", "collation", "goûter", "gouter")}
SLOT_LABEL = {"en": {"breakfast": "breakfasts", "lunch": "lunches", "snack": "snacks"},
              "fr": {"breakfast": "déjeuners", "lunch": "dîners", "snack": "collations"}}
ALLERGEN_WORDS = {"peanut": ("peanut", "arachide", "cacahuete"), "tree_nut": ("tree nut", "nut", "noix"),
                  "milk": ("milk", "dairy", "lait", "laitier"), "egg": ("egg", "oeuf"), "gluten": ("gluten", "wheat", "ble"),
                  "soy": ("soy", "soja"), "fish": ("fish", "poisson"), "shellfish": ("shellfish", "crustace", "fruits de mer"),
                  "sesame": ("sesame",), "mustard": ("mustard", "moutarde")}


def _norm(s: str) -> str:
    s = unicodedata.normalize("NFKD", s.lower())
    return "".join(c for c in s if not unicodedata.combining(c))


def _has(text: str, *words: str) -> bool:
    return any(re.search(rf"\b{re.escape(_norm(w))}", text) for w in words)


def _day_in(text: str) -> int | None:
    for w, i in DAYS.items():
        if re.search(rf"\b{w}\b", text):
            return i
    if _has(text, "today", "tonight", "aujourd", "ce soir"):
        from datetime import date
        return date.today().weekday()
    if _has(text, "tomorrow", "demain"):
        from datetime import date
        return (date.today().weekday() + 1) % 7
    return None


def _money(x: float) -> str:
    return f"${x:,.2f}"


ALLERGEN_FR = {"peanut": "arachides", "tree_nut": "noix", "milk": "lait", "egg": "œufs", "gluten": "gluten",
               "soy": "soja", "fish": "poisson", "shellfish": "crustacés et mollusques", "sesame": "sésame", "mustard": "moutarde"}


def _fr_money(text: str) -> str:
    """French Canadian amounts: $1,234.50 -> 1 234,50 $."""
    def fix(m):
        whole, cents = m.group(1).replace(",", "\u00a0"), m.group(2)
        return f"{whole},{cents}\u00a0$"
    return re.sub(r"\$([\d,]+)\.(\d{2})", fix, text)


def _re_any(text: str, patterns) -> bool:
    return any(re.search(p, text) for p in patterns)


class Assistant(KnowledgeMixin):
    ABOUT_WORDS = (r"how (does|do) (this|it|the (web)?site|the app|family table|you) work", r"what (is|s) (this|family table)",
                   r"how it works", r"comment (ca|cela) (marche|fonctionne)", r"comment fonctionne", r"why (should|would) (i|we)", r"pourquoi")
    def __init__(self, session: Session, h: Household, lang: str = "en"):
        self.s, self.h, self.fr = session, h, lang == "fr"

    def t(self, en: str, fr: str) -> str:
        if not self.fr:
            return en
        from .i18n.translate import names
        return names(_fr_money(fr))  # recipe titles and product names in French too

    def allergen_names(self, keys) -> str:
        keys = sorted(keys)
        return ", ".join(ALLERGEN_FR.get(a, a) for a in keys) if self.fr else ", ".join(a.replace("_", " ") for a in keys)

    def day_name(self, d: int) -> str:
        return DAY_FR[d] if self.fr else DAY_NAMES[d]

    def plan(self) -> MealPlan | None:
        return self.s.exec(select(MealPlan).where(MealPlan.household_id == self.h.id, MealPlan.current == True)  # noqa: E712
                           .order_by(MealPlan.id.desc())).first()

    # ------------------------------------------------------------------ entry point
    def reply(self, message: str, history: list[dict]) -> dict:
        text = _norm(message)
        plan = self.plan()
        self._text = text
        self._turn = sum(1 for m in history if m.get("role") == "user")
        self._last = next((m.get("content", "") for m in reversed(history) if m.get("role") == "assistant"), "")
        if not self.h.store_id:  # still answering the 10 questions: general questions still get a real answer
            for handler in (self.h_privacy, self.h_thanks, self.h_who, self.h_free, self.h_language, self.h_how_choose):
                out = handler(text, plan)
                if out:
                    return out
            if _re_any(text, self.ABOUT_WORDS):
                return self.say(self.t(
                    "Answer the 10 questions (who's at your table, budget, allergies, tastes and your store), and Family Table "
                    "plans your week from that store's deals, inside your budget and around your allergies, then gives you one "
                    "shopping list in aisle order. You're on the questions now; it takes about two minutes.",
                    "Répondez aux 10 questions (qui est à table, budget, allergies, goûts et épicerie), et Family Table planifie "
                    "votre semaine à partir des aubaines de cette épicerie, dans votre budget et selon vos allergies, puis vous "
                    "donne une seule liste d'épicerie classée par allée. Vous êtes rendu aux questions : ça prend environ deux minutes."),
                    [{"label": self.t("Back to the questions", "Retour aux questions"), "to": "/setup"}])
            return self.say(self.t(
                "Once you finish the 10 questions and pick your store, I can tell you what's for dinner, check your budget, "
                "find deals and check dishes for allergies. Ask me how it works in the meantime.",
                "Quand vous aurez terminé les 10 questions et choisi votre épicerie, je pourrai vous dire ce qu'on mange, vérifier "
                "votre budget, trouver des aubaines et vérifier les allergies. D'ici là, demandez-moi comment ça marche."),
                [{"label": self.t("Back to the questions", "Retour aux questions"), "to": "/setup"},
                 {"label": self.t("How does this work?", "Comment ça marche?"), "ask": self.t("How does this work?", "Comment ça marche?")}])
        handlers = (
            self.h_privacy, self.h_edit, self.h_thanks, self.h_greet, self.h_about, self.h_why, self.h_how_choose, self.h_who,
            self.h_free, self.h_language, self.h_recipe,
            self.h_add_slot, self.h_swap, self.h_safety,
            self.h_savings, self.h_scene, self.h_voila, self.h_store, self.h_quick, self.h_kids, self.h_healthy, self.h_veg,
            self.h_waste, self.h_extremes,
            self.h_budget, self.h_cheaper, self.h_tonight, self.h_deals, self.h_day, self.h_list, self.h_help,
        )
        for handler in handlers:
            out = handler(text, plan)
            if out:
                return out
        return self.ask_claude(message, history, plan) or self.smart_fallback(text)

    def say(self, reply: str, actions: list | None = None, changed: bool = False) -> dict:
        return {"reply": reply, "actions": actions or [], "plan_changed": changed}

    # ------------------------------------------------------------------ handlers
    def h_help(self, text, plan):
        if not _has(text, "help", "hi", "hello", "hey", "what can you", "aide", "bonjour", "salut", "allo"):
            return None
        return self.say(self.t(
            "Hi! I know your week, your store's deals and your household's allergies. Ask me things like "
            "\"what's for Wednesday?\", \"swap Thursday\", \"am I under budget?\", \"is the butter chicken safe for milk?\" "
            "or \"add breakfasts\".",
            "Bonjour! Je connais votre semaine, les aubaines de votre épicerie et vos allergies. Essayez « qu'est-ce qu'on mange mercredi? », "
            "« change jeudi », « suis-je dans mon budget? », « comment faire la chaudrée? » ou « ajoute les déjeuners »."), self.suggestions())

    def h_day(self, text, plan):
        d = _day_in(text)
        if d is None or not plan or not _has(text, "what", "whats", "dinner", "eat", "for", "souper", "manger", "quoi", "menu"):
            return None
        it = self.s.exec(select(MealPlanItem).where(MealPlanItem.plan_id == plan.id, MealPlanItem.slot == "dinner",
                                                    MealPlanItem.day == d)).first()
        if not it:
            return self.say(self.t(f"No dinner planned for {self.day_name(d)}. Your week covers {self.h.dinners_per_week} dinners.",
                                   f"Aucun souper n'est prévu {self.day_name(d)}."))
        r = self.s.get(Recipe, it.recipe_id)
        import json
        from .i18n.translate import reason
        why = "; ".join((reason(x["text"]) if self.fr else x["text"]) for x in json.loads(it.reasons)[:3])
        return self.say(self.t(f"{self.day_name(d)}: {r.title} ({_money(it.cost)}, {r.cook_min} min). Why: {why}.",
                               f"{self.day_name(d).capitalize()} : {r.title} ({_money(it.cost)}, {r.cook_min} min). Pourquoi : {why}."),
                        [{"label": self.t("Swap it", "Changer"), "do": f"swap:{d}"}, {"label": self.t("See the recipe", "Voir la recette"), "to": f"/recipe/{r.id}"}])

    def h_swap(self, text, plan):
        if not plan or not _has(text, "swap", "change", "replace", "different", "something else", "dont want", "changer", "remplace", "autre"):
            return None
        d = _day_in(text)
        if d is None:
            return self.say(self.t("Which day should I swap? For example: \"swap Wednesday\".", "Quel jour dois-je changer? Par exemple « change mercredi »."),
                            [{"label": self.day_name(i).capitalize(), "do": f"swap:{i}"} for i in range(min(self.h.dinners_per_week, 7))])
        return self.do(f"swap:{d}")

    def h_budget(self, text, plan):
        if not plan or not _has(text, "budget", "spend", "spending", "cost", "afford", "money", "total", "how much", "combien", "cout", "depense", "argent"):
            return None
        data = plan_json(self.s, plan, self.h)
        left = data["budget"] - data["total_cost"]
        label = {"en": {**SLOT_LABEL["en"], "dinner": "dinners"}, "fr": {**SLOT_LABEL["fr"], "dinner": "soupers"}}["fr" if self.fr else "en"]
        parts = ", ".join(f"{label[k]} {_money(v)}" for k, v in data["spend"].items())
        msg = self.t(
            f"This week is {_money(data['total_cost'])} of your {_money(data['budget'])} budget, "
            + (f"{_money(left)} to spare." if left >= 0 else f"{_money(-left)} over.")
            + f" You're saving {_money(data['savings'])} on deals. By meal: {parts}.",
            f"Cette semaine coûte {_money(data['total_cost'])} sur un budget de {_money(data['budget'])} : "
            + (f"il vous reste {_money(left)}." if left >= 0 else f"vous dépassez de {_money(-left)}.")
            + f" Les aubaines vous font économiser {_money(data['savings'])}. Par repas : {parts}.")
        acts = [{"label": self.t("Open budgeting", "Voir le budget"), "to": "/budget"}]
        if left < 0:
            acts.insert(0, {"label": self.t("Make it cheaper", "Réduire le coût"), "do": "save_max"})
        return self.say(msg, acts)

    def h_cheaper(self, text, plan):
        if not _has(text, "cheaper", "save more", "less expensive", "lower", "moins cher", "economiser"):
            return None
        return self.do("save_max")

    def h_tonight(self, text, plan):
        if not _has(text, "tonight", "markdown", "enjoy tonight", "ce soir", "liquidation"):
            return None
        store = self.s.get(Store, self.h.store_id)
        cat = load_catalog(self.s, store)
        prof = profile_of(self.h, self.s)
        md = {p.id for p in cat.products.values() if p.deal_type == "markdown"}
        best = None
        for r in cat.recipes.values():
            if r.meal != "dinner":
                continue
            rr, _ = resolve(r, cat, prof)
            if rr and any(p.id in md for p, _ in rr.lines):
                saved = portion_cost(rr, True) - portion_cost(rr)
                if not best or saved > best[1]:
                    best = (rr, saved)
        if not best:
            return self.say(self.t("No markdowns that fit your household yet today. Check back after 4 pm.",
                                   "Aucune liquidation qui convient à votre foyer pour l'instant."), [{"label": self.t("See Tonight", "Ce soir"), "to": "/tonight"}])
        rr, saved = best
        items = ", ".join(p.name for p, _ in rr.lines if p.id in md)
        return self.say(self.t(f"Try {rr.recipe.title} tonight: {items} marked down, saving about {_money(saved)}. Ready in {rr.recipe.cook_min} min.",
                               f"Ce soir : {rr.recipe.title}. {items} en liquidation, environ {_money(saved)} d'économies."),
                        [{"label": self.t("See the recipe", "Voir la recette"), "to": f"/recipe/{rr.recipe.id}"}, {"label": self.t("All markdowns", "Toutes les liquidations"), "to": "/tonight"}])

    def h_deals(self, text, plan):
        if not _has(text, "deal", "sale", "flyer", "special", "on sale", "scene", "aubaine", "rabais", "circulaire", "solde"):
            return None
        store = self.s.get(Store, self.h.store_id)
        rows = []
        for d in active_deals(self.s, store):
            p = self.s.get(Product, d.product_id)
            pct = round((1 - d.deal_price / p.regular_price) * 100)
            rows.append((pct, p.name, d.deal_price))
        rows.sort(reverse=True)
        top = "; ".join(f"{n} {_money(pr)} ({pct}% off)" for pct, n, pr in rows[:5])
        return self.say(self.t(f"Best deals at your store right now: {top}.", f"Meilleures aubaines : {top}."),
                        [{"label": self.t("All deals", "Toutes les aubaines"), "to": "/deals"}])

    def h_list(self, text, plan):
        if not plan or not _has(text, "list", "shopping", "groceries", "liste", "epicerie"):
            return None
        data = plan_json(self.s, plan, self.h)
        on_deal = sum(1 for m in data["meals"] + data["extras"] for i in m["ingredients"] if i.get("deal_type"))
        pantry = len({i["name"] for m in data["meals"] + data["extras"] for i in m["ingredients"] if i.get("in_pantry")})
        return self.say(self.t(
            f"Your list has {data['list_count']} items for {_money(data['total_cost'])}, sorted by aisle so you walk the store once. "
            f"{data['local_count']} are Atlantic-grown or made, and {pantry} things you already have at home are left off. "
            f"Tick items off as you shop, or send the whole list to Voilà.",
            f"Votre liste compte {data['list_count']} articles pour {_money(data['total_cost'])}, classés par allée pour faire le tour une seule fois. "
            f"{data['local_count']} viennent de l'Atlantique, et {pantry} produits que vous avez déjà à la maison n'y sont pas. "
            f"Cochez les articles en magasinant, ou envoyez la liste à Voilà."),
            [{"label": self.t("Open my list", "Ouvrir ma liste"), "to": "/list"}, {"label": self.t("Voilà cart", "Panier Voilà"), "to": "/voila"}])

    def h_add_slot(self, text, plan):
        for slot, words in SLOT_WORDS.items():
            if _has(text, *words) and _has(text, "add", "plan", "include", "also", "ajoute", "planifie", "inclure", "aussi"):
                return self.do(f"enable:{slot}")
            if _has(text, *words) and plan:
                items = self.s.exec(select(MealPlanItem).where(MealPlanItem.plan_id == plan.id, MealPlanItem.slot == slot)).all()
                if not items:
                    return self.say(self.t(f"You're not planning {SLOT_LABEL['en'][slot]} yet. Want me to add them?",
                                           f"Vous ne planifiez pas encore les {SLOT_LABEL['fr'][slot]}. Je les ajoute?"),
                                    [{"label": self.t(f"Add {SLOT_LABEL['en'][slot]}", f"Ajouter les {SLOT_LABEL['fr'][slot]}"), "do": f"enable:{slot}"}])
                names = "; ".join(f"{self.s.get(Recipe, i.recipe_id).title} ({', '.join(self.day_name(int(d))[:3] for d in i.covers.split(','))})" for i in items)
                return self.say(self.t(f"Your {SLOT_LABEL['en'][slot]} this week: {names}.", f"Vos {SLOT_LABEL['fr'][slot]} : {names}."),
                                [{"label": self.t("See my week", "Voir ma semaine"), "to": "/plan"}])
        return None

    def h_safety(self, text, plan):
        allergens = {a for a, words in ALLERGEN_WORDS.items() if _has(text, *words)}
        if not (_has(text, "safe", "allerg", "contain", "sans", "securitaire", "contient") or allergens):
            return None
        targets = allergens or self.h.allergen_set()
        if not targets:
            return self.say(self.t("You haven't told me about any allergies. Add them in your answers and I'll screen every meal.",
                                   "Aucune allergie enregistrée. Ajoutez-les et je vérifierai chaque repas."), [{"label": self.t("Edit answers", "Modifier"), "to": "/setup"}])
        recipe = self._match(Recipe, "title", text)
        if recipe:
            store = self.s.get(Store, self.h.store_id)
            cat = load_catalog(self.s, store)
            prof = profile_of(self.h, self.s)
            prof.allergens = set(targets)
            rr, why = resolve(cat.recipes[recipe.id], cat, prof)
            names = self.allergen_names(targets)
            if rr:
                swaps = f" (with safe swaps: {'; '.join(f'{a.name} for {b.name}' for a, b, _ in rr.swaps)})" if rr.swaps else ""
                msg = self.t(f"Yes: {recipe.title} can be made free of {names} using verified product data{swaps}. Always check the label too.",
                             f"Oui : {recipe.title} peut être préparé sans {names}{swaps}. Vérifiez toujours l'étiquette.")
            else:
                msg = self.t(f"Not as planned: {recipe.title} {why}, and there's no verified safe swap at your store.",
                             f"Non : {recipe.title} ne convient pas à votre foyer, et aucun substitut vérifié n'est disponible.")
            return self.say(msg, [{"label": self.t("See the recipe", "Voir la recette"), "to": f"/recipe/{recipe.id}"}])
        product = self._match(Product, "name", text)
        if product:
            tags = self.s.exec(select(ProductTag).where(ProductTag.product_id == product.id, ProductTag.tag_type == "allergen")).all()
            if any(not t.verified for t in tags):
                return self.say(self.t(f"{product.name} is still waiting for a person to verify its allergen data, so I leave it out of plans for allergic households.",
                                       f"{product.name} attend une vérification humaine; je l'exclus des plans."))
            has = {t.tag for t in tags} & set(targets)
            return self.say(self.t(f"{product.name} {'contains ' + ', '.join(sorted(has)) if has else 'has none of: ' + ', '.join(sorted(targets))} (verified data). Always read the label.",
                                   f"{product.name} {'contient : ' + self.allergen_names(has) if has else 'ne contient aucun de ces allergènes : ' + self.allergen_names(targets)} (données vérifiées). Lisez toujours l'étiquette."))
        names = self.allergen_names(self.h.allergen_set() or targets)
        return self.say(self.t(f"Every meal in your plan was checked against {names} using human-verified product data. Name a dish or product and I'll check it.",
                               f"Chaque repas a été vérifié pour : {names}. Nommez un plat ou un produit et je le vérifie."))

    def _match(self, model, field, text):
        best, best_len = None, 0
        for row in self.s.exec(select(model)).all():
            words = [w for w in re.findall(r"[a-z]+", _norm(getattr(row, field))) if len(w) > 3]
            hit = sum(1 for w in words if w in text)
            if hit and hit > best_len:
                best, best_len = row, hit
        return best

    # ------------------------------------------------------------------ actions (also reachable from buttons)
    def do(self, action: str) -> dict:
        plan = self.plan()
        if action.startswith("swap:") and plan:
            d = int(action.split(":")[1])
            items = self.s.exec(select(MealPlanItem).where(MealPlanItem.plan_id == plan.id, MealPlanItem.slot == "dinner")).all()
            target = next((i for i in items if i.day == d), None)
            if not target:
                return self.say(self.t(f"There's no dinner on {self.day_name(d)} to swap.", f"Pas de souper {self.day_name(d)}."))
            old = self.s.get(Recipe, target.recipe_id).title
            new = generate_for_household(self.s, self.h, locked={i.day: i.recipe_id for i in items if i.day != d}, exclude={target.recipe_id})
            it = self.s.exec(select(MealPlanItem).where(MealPlanItem.plan_id == new.id, MealPlanItem.slot == "dinner", MealPlanItem.day == d)).first()
            r = self.s.get(Recipe, it.recipe_id)
            return self.say(self.t(f"Done. {self.day_name(d)} is now {r.title} instead of {old} ({_money(it.cost)}). Your list is updated.",
                                   f"C'est fait. {self.day_name(d).capitalize()} : {r.title} au lieu de {old}."),
                            [{"label": self.t("See my week", "Voir ma semaine"), "to": "/plan"}], changed=True)
        if action.startswith("enable:"):
            slot = action.split(":")[1]
            setattr(self.h, {"breakfast": "plan_breakfast", "lunch": "plan_lunch", "snack": "plan_snacks"}[slot], True)
            count_field = {"breakfast": "breakfasts_per_week", "lunch": "lunches_per_week", "snack": "snacks_per_week"}[slot]
            if not getattr(self.h, count_field):
                setattr(self.h, count_field, {"breakfast": 7, "lunch": 5, "snack": 7}[slot])
            if slot == "lunch":
                self.h.lunch_leftovers = False
            self.s.add(self.h)
            self.s.commit()
            generate_for_household(self.s, self.h)
            return self.say(self.t(f"Added {SLOT_LABEL['en'][slot]} to your week, inside the same budget. Have a look.",
                                   f"Les {SLOT_LABEL['fr'][slot]} sont ajoutés, dans le même budget."),
                            [{"label": self.t("See my week", "Voir ma semaine"), "to": "/plan"}, {"label": self.t("Budget", "Budget"), "to": "/budget"}], changed=True)
        if action == "save_max":
            self.h.price_sensitivity = "save_max"
            self.s.add(self.h)
            self.s.commit()
            p = generate_for_household(self.s, self.h)
            return self.say(self.t(f"Switched you to \"save the most\" and re-planned: the week is now {_money(p.total_cost)}.",
                                   f"Mode « économiser au maximum » activé : la semaine coûte maintenant {_money(p.total_cost)}."),
                            [{"label": self.t("See my week", "Voir ma semaine"), "to": "/plan"}], changed=True)
        return self.fallback()

    # ------------------------------------------------------------------ open questions
    def ask_claude(self, message: str, history: list[dict], plan) -> dict | None:
        if not AI_ENABLED:
            return None
        facts = self._facts(plan)
        system = (
            "You are 'Ask Family Table', the assistant in a Sobeys meal-planning prototype for Maritime families. "
            "Answer in 1-3 short sentences" + (", in French" if self.fr else "") + ". Use only the household facts given; "
            "if something isn't in them, say so and suggest what the shopper can do in the app (plan, list, deals, tonight, budget). "
            "Never decide whether food is safe for an allergy: say the app checks every ingredient against verified product data "
            "and they should read the label. No medical advice. No emoji, no markdown.\n\nHousehold facts:\n" + facts)
        msgs = [{"role": m["role"], "content": m["content"]} for m in history[-6:] if m.get("role") in ("user", "assistant") and m.get("content")]
        msgs.append({"role": "user", "content": message})
        try:
            client = anthropic.Anthropic(timeout=12.0, max_retries=0)
            resp = client.beta.messages.create(
                model=AI_MODEL, max_tokens=1024, system=system, messages=msgs,
                output_config={"effort": "low"}, betas=["server-side-fallback-2026-07-01"], fallbacks="default",
            )
            if resp.stop_reason == "refusal":
                return None
            text = "".join(b.text for b in resp.content if b.type == "text").strip()
            return self.say(text, self.suggestions()) | {"source": "ai"} if text else None
        except anthropic.APIStatusError as e:
            log.warning("Assistant: Claude API error %s", e.status_code)
        except anthropic.APIConnectionError:
            log.warning("Assistant: could not reach the Claude API")
        except Exception as e:  # missing credentials etc.
            log.info("Assistant: AI unavailable (%s)", type(e).__name__)
        return None

    def _facts(self, plan) -> str:
        h = self.h
        lines = [f"{h.adults} adults, {h.kids} kids; weekly budget ${h.budget_weekly:.0f}; allergies: {', '.join(sorted(h.allergen_set())) or 'none'}; "
                 f"diets: {', '.join(sorted(h.diet_set())) or 'none'}; max cook time {h.max_cook_min} min."]
        if plan:
            data = plan_json(self.s, plan, h)
            lines.append(f"Plan total ${data['total_cost']:.2f}, saving ${data['savings']:.2f}.")
            lines += [f"{m['day_name']} dinner: {m['recipe']['title']} (${m['cost']:.2f})" for m in data["meals"]]
            lines += [f"{e['slot']}: {e['recipe']['title']} on days {e['covers']}" for e in data["extras"]]
        return "\n".join(lines)

    def suggestions(self) -> list:
        return [{"label": self.t("What's for tonight?", "On mange quoi ce soir?"), "ask": self.t("What's for dinner today?", "Qu'est-ce qu'on mange aujourd'hui?")},
                {"label": self.t("Am I under budget?", "Suis-je dans mon budget?"), "ask": self.t("Am I under budget?", "Suis-je dans mon budget?")},
                {"label": self.t("Best deals", "Meilleures aubaines"), "ask": self.t("What are the best deals?", "Quelles sont les meilleures aubaines?")}]

    def fallback(self) -> dict:
        if hasattr(self, "_text"):
            return self.smart_fallback(self._text)
        return self.say(self.t(
            "I can help with your week: ask what's for a day, swap a dinner, check your budget, check a dish for an allergy, "
            "find deals or markdowns, or add breakfasts, lunches and snacks.",
            "Je peux vous aider : demandez le menu d'un jour, remplacez un souper, vérifiez votre budget ou une allergie, "
            "trouvez des aubaines, ou ajoutez les déjeuners, les dîners et les collations."), self.suggestions())

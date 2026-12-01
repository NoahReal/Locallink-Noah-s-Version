"""More of 'Ask Family Table': questions about the site itself, and about this household's week.

Every answer is built from the shopper's own plan (their savings, their dinners, their store), so two
households asking the same thing get different, specific answers. Each topic has a few phrasings, and the
assistant never gives the same wording twice in a row. Works in English and French with no AI key.
"""
from __future__ import annotations

import re
import zlib

from sqlmodel import select

from .i18n.recipes_fr import RECIPES_FR
from .models import Recipe, RecipeIngredient, Product, Store, City


def _norm(s: str) -> str:
    import unicodedata
    s = unicodedata.normalize("NFKD", s.lower())
    return "".join(c for c in s if not unicodedata.combining(c))


def _re(text: str, *patterns: str) -> bool:
    return any(re.search(p, text) for p in patterns)


STOP = {"with", "and", "the", "for", "your", "style", "aux", "avec", "les", "des", "et", "de", "du", "la", "le",
        "sur", "maison", "easy", "quick", "homemade", "rapide", "facile", "semaine", "weeknight", "classic", "classique",
        "hearty", "copieux", "copieuse", "simple", "crispy", "croustillant", "croustillants", "loaded", "garnis", "night", "soiree",
        "dinner", "souper", "lunch", "breakfast", "dejeuner", "diner"}


class KnowledgeMixin:
    """Mixed into Assistant: needs self.s, self.h, self.fr, self.t, self.say, self.day_name, self.plan."""

    # ------------------------------------------------------------------ plumbing
    def kb_handlers(self):
        return (self.h_thanks, self.h_greet, self.h_about, self.h_why, self.h_how_choose, self.h_privacy, self.h_who,
                self.h_free, self.h_language, self.h_edit, self.h_savings, self.h_scene, self.h_voila, self.h_store,
                self.h_recipe, self.h_quick, self.h_kids, self.h_healthy, self.h_veg, self.h_waste, self.h_extremes)

    def pick(self, *variants: tuple[str, str]) -> str:
        """One of several phrasings (en, fr), varied by turn and never the same as the last reply."""
        texts = [self.t(en, fr) for en, fr in variants]
        start = (zlib.crc32(self._text.encode()) + self._turn) % len(texts)
        for k in range(len(texts)):
            cand = texts[(start + k) % len(texts)]
            if cand != self._last:
                return cand
        return texts[start]

    def week(self) -> dict | None:
        if not hasattr(self, "_week"):
            from .serialize import plan_json
            plan = self.plan()
            self._week = plan_json(self.s, plan, self.h) if plan else None
        return self._week

    def m(self, x: float) -> str:
        return f"${x:,.2f}"

    def title(self, r) -> str:
        return (RECIPES_FR.get(r.key, (r.title,))[0]) if self.fr else r.title

    def chips(self, *keys: str) -> list:
        pool = {
            "tonight": ("What's for tonight?", "On mange quoi ce soir?", "What's for dinner today?", "Qu'est-ce qu'on mange aujourd'hui?"),
            "budget": ("Am I under budget?", "Suis-je dans mon budget?", "Am I under budget?", "Suis-je dans mon budget?"),
            "deals": ("Best deals", "Meilleures aubaines", "What are the best deals?", "Quelles sont les meilleures aubaines?"),
            "how": ("How does this work?", "Comment ça marche?", "How does Family Table work?", "Comment fonctionne Family Table?"),
            "why": ("Why use it?", "Pourquoi l'utiliser?", "Why should I use Family Table?", "Pourquoi utiliser Family Table?"),
            "quick": ("Quickest dinner", "Souper le plus rapide", "What's my quickest dinner?", "Quel est mon souper le plus rapide?"),
            "save": ("How much am I saving?", "Combien j'économise?", "How much am I saving?", "Combien est-ce que j'économise?"),
            "kids": ("Kid-friendly?", "Pour les enfants?", "Which dinners will the kids like?", "Quels soupers les enfants vont aimer?"),
            "waste": ("Less waste", "Moins de gaspillage", "How does it cut food waste?", "Comment ça réduit le gaspillage?"),
            "choose": ("How are meals picked?", "Comment les repas sont choisis?", "How do you pick my meals?", "Comment choisissez-vous mes repas?"),
            "store": ("My store", "Mon épicerie", "Which store am I shopping at?", "À quelle épicerie je magasine?"),
        }
        out = []
        for k in keys:
            en_l, fr_l, en_a, fr_a = pool[k]
            out.append({"label": self.t(en_l, fr_l), "ask": self.t(en_a, fr_a)})
        return out

    def rotating_chips(self) -> list:
        sets = [("how", "tonight", "save"), ("why", "quick", "deals"), ("choose", "budget", "waste"), ("tonight", "kids", "store")]
        return self.chips(*sets[(self._turn + zlib.crc32(self._text.encode())) % len(sets)])

    def find_recipe(self, text: str, prefer_plan: bool = True):
        """Best recipe named in the text (English or French title), whole words only.

        "the salmon" is enough when salmon is in this week's plan or only in a few recipes; a common word
        like "chicken" needs a second word to pin it down.
        """
        planned = set()
        w = self.week()
        if w:
            planned = {m["recipe"]["id"] for m in w["meals"]} | {e["recipe"]["id"] for e in w["extras"]}
        rows = []
        df: dict[str, int] = {}
        for r in self.s.exec(select(Recipe)).all():
            for title in (r.title, RECIPES_FR.get(r.key, ("",))[0]):
                words = list(dict.fromkeys(x for x in re.findall(r"[a-z]+", _norm(title)) if len(x) > 3 and x not in STOP))
                rows.append((r, words))
                for x in words:
                    df[x] = df.get(x, 0) + 1
        best, best_score = None, 0.0
        for r, words in rows:
            hits = [x for x in words if re.search(rf"\b{x}s?\b", text)]
            if not hits:
                continue
            in_plan = r.id in planned
            if len(hits) < 2 and len(hits) / len(words) < 0.5 and not in_plan and df[hits[0]] > 3:
                continue
            score = len(hits) + len(hits) / len(words) + (1.5 if prefer_plan and in_plan else 0) + sum(1 / df[x] for x in hits)
            if score > best_score:
                best, best_score = r, score
        return best

    # ------------------------------------------------------------------ small talk
    def h_thanks(self, text, plan):
        if len(text.split()) > 6 or not _re(text, r"\b(thanks?|thank you|thx|ty|merci|great|awesome|perfect|cool|nice|super|parfait|genial|ok|okay)\b"):
            return None
        return self.say(self.pick(
            ("Anytime. Enjoy the week!", "Avec plaisir. Bonne semaine!"),
            ("Glad that helped. I'm here if you want to swap anything.", "Content d'avoir aidé. Je suis là si vous voulez changer un repas."),
            ("You're welcome! Your list is ready whenever you are.", "De rien! Votre liste est prête quand vous l'êtes."),
        ), self.rotating_chips())

    def h_greet(self, text, plan):
        if len(text.split()) > 5 or not _re(text, r"^(hi|hello|hey|hiya|good (morning|afternoon|evening)|bonjour|salut|allo|bonsoir|yo)\b"):
            return None
        w = self.week()
        hook_en = hook_fr = ""
        if w and w["meals"]:
            first = w["meals"][0]
            hook_en = f" Your week starts with {first['recipe']['title']}, and you're saving {self.m(w['savings'])} on deals."
            hook_fr = f" Votre semaine commence avec {first['recipe']['title']}, et vous économisez {self.m(w['savings'])} grâce aux aubaines."
        return self.say(self.pick(
            ("Hi! I know your week, your store's deals and your allergies." + hook_en, "Bonjour! Je connais votre semaine, les aubaines de votre épicerie et vos allergies." + hook_fr),
            ("Hello! Ask me anything about this week's meals, your budget or your list." + hook_en, "Bonjour! Posez-moi vos questions sur vos repas, votre budget ou votre liste." + hook_fr),
            ("Hey there. Want to know what's for dinner, or how to save a bit more?" + hook_en, "Salut! Voulez-vous savoir ce qu'on mange, ou comment économiser un peu plus?" + hook_fr),
        ), self.rotating_chips())

    # ------------------------------------------------------------------ about the site
    def h_about(self, text, plan):
        if not _re(text, r"how (does|do) (this|it|the (web)?site|the app|family table|you) work", r"how (do|can) i use",
                   r"what (is|s) (this|family table|this (web)?site|this app)", r"what do you do", r"^explain", r"how it works",
                   r"comment (ca|cela|ça) (marche|fonctionne)", r"comment fonctionne", r"c.est quoi (ce site|cette (appli|application)|family table|ca)\b",
                   r"comment utiliser"):
            return None
        w = self.week()
        store = self.s.get(Store, self.h.store_id)
        n = len(w["meals"]) if w else self.h.dinners_per_week
        en = (f"Three steps. First, you answer 10 quick questions: who's at your table, your budget, allergies, tastes and your store. "
              f"Then Family Table reads this week's deals at {store.name.replace(' (Demo)', '')} and plans {n} dinners (plus breakfasts, lunches and snacks if you like) "
              f"that fit your budget and skip anything your household can't eat. Last, it turns the week into one shopping list in aisle order, "
              f"with every pack sized so little goes to waste.")
        fr = (f"Trois étapes. D'abord, vous répondez à 10 questions rapides : qui est à table, votre budget, vos allergies, vos goûts et votre épicerie. "
              f"Ensuite, Family Table lit les aubaines de la semaine chez {store.name.replace(' (Demo)', '')} et planifie {n} soupers (et, si vous voulez, les déjeuners, les dîners "
              f"et les collations) qui respectent votre budget et évitent tout ce que votre foyer ne peut pas manger. Enfin, la semaine devient une seule "
              f"liste d'épicerie classée par allée, avec des formats choisis pour limiter le gaspillage.")
        if w:
            en += f" Right now your week is {self.m(w['total_cost'])}, saving {self.m(w['savings'])}."
            fr += f" En ce moment, votre semaine coûte {self.m(w['total_cost'])}, soit {self.m(w['savings'])} d'économies."
        return self.say(self.t(en, fr), [{"label": self.t("See my week", "Voir ma semaine"), "to": "/plan"},
                                          {"label": self.t("My 10 answers", "Mes 10 réponses"), "to": "/setup"}] + self.chips("choose"))

    def h_why(self, text, plan):
        if not _re(text, r"why (should|would|do) (i|we|anyone|people)", r"why use", r"worth it", r"what.?s the point", r"\bbenefits?\b",
                   r"why is (this|it) (good|better|useful)", r"what.?s in it for me", r"sell me", r"pourquoi (utiliser|devrais|l.utiliser)",
                   r"avantages?", r"ca vaut", r"a quoi (ca|ça) sert"):
            return None
        w = self.week()
        if not w:
            return self.say(self.t("Answer the 10 questions and I'll show you exactly what you'd save this week.",
                                   "Répondez aux 10 questions et je vous montre exactement ce que vous économiseriez cette semaine."),
                            [{"label": self.t("Answer the 10 questions", "Répondre aux 10 questions"), "to": "/setup"}])
        deals = sum(1 for m in w["meals"] + w["extras"] if any(r["kind"] in ("flyer", "markdown", "scene_plus") for r in m["reasons"]))
        reuse = sum(1 for m in w["meals"] if any(r["kind"] == "reuse" for r in m["reasons"]))
        allerg = ", ".join(w["household"]["allergens"])
        pts_en = f", earns about {w['est_points']} Scene+ points" if w.get("est_points") else ""
        pts_fr = f", vous rapporte environ {w['est_points']} points Scène+" if w.get("est_points") else ""
        safe_en = f" Every meal was checked for your household's allergies ({allerg.replace('_', ' ')}) using verified product data." if allerg else ""
        safe_fr = (f" Chaque repas a été vérifié pour les allergies de votre foyer ({self.allergen_names(w['household']['allergens'])}) à l'aide de données vérifiées.") if allerg else ""
        base_en = (f"Because it does the Sunday-night planning for you. This week it saves you {self.m(w['savings'])} on deals{pts_en}, "
                   f"and {deals} of your meals are built around something on sale.{safe_en}")
        base_fr = (f"Parce qu'il fait la planification du dimanche soir à votre place. Cette semaine, il vous fait économiser {self.m(w['savings'])}{pts_fr}, "
                   f"et {deals} de vos repas sont bâtis autour d'un produit en solde.{safe_fr}")
        return self.say(self.pick(
            (base_en + f" {reuse} dinners reuse ingredients you already bought, so less ends up in the bin.",
             base_fr + f" {reuse} soupers réutilisent des ingrédients déjà achetés : moins de gaspillage."),
            (f"Three reasons, from your own week: you save {self.m(w['savings'])} without clipping a coupon, you get one list of "
             f"{w['list_count']} items in aisle order, and you never have to wonder what's for supper.{safe_en}",
             f"Trois raisons, tirées de votre semaine : vous économisez {self.m(w['savings'])} sans découper de coupon, vous avez une seule liste de "
             f"{w['list_count']} articles classés par allée, et vous savez toujours ce qu'on mange pour souper.{safe_fr}"),
        ), [{"label": self.t("See my savings", "Voir mes économies"), "to": "/budget"}] + self.chips("how", "waste"))

    def h_how_choose(self, text, plan):
        if not _re(text, r"how (do|did) you (pick|choose|decide|select)", r"why (this|these|that) (meal|dinner|recipe)s?", r"why did you (pick|choose)",
                   r"how (are|were) (the )?(meals|dinners|recipes) (picked|chosen|selected)", r"\balgorithm", r"how does it (pick|choose|decide)",
                   r"comment (choisis|choisissez|avez-vous choisi)", r"pourquoi ce (repas|souper|plat)"):
            return None
        h = self.h
        en = ("Safety comes first: any recipe with an ingredient that isn't verified safe for your household is ruled out, never just ranked lower. "
              "Then each remaining recipe is scored on what it costs at your store this week (deals and same-day markdowns count most), "
              f"how well it fits your tastes, a {h.max_cook_min}-minute cook time, and whether it reuses something you're already buying. "
              "The week is built one day at a time so the total stays inside your budget. Tap any meal to see its reasons.")
        fr = ("La sécurité d'abord : toute recette contenant un ingrédient non vérifié pour votre foyer est exclue, pas seulement moins bien classée. "
              "Ensuite, chaque recette restante reçoit une note selon son coût à votre épicerie cette semaine (les aubaines et les rabais du jour comptent le plus), "
              f"vos goûts, un temps de cuisson de {h.max_cook_min} minutes au plus, et la réutilisation d'ingrédients déjà achetés. "
              "La semaine est bâtie jour par jour pour rester dans votre budget. Touchez un repas pour voir ses raisons.")
        return self.say(self.t(en, fr), [{"label": self.t("See my week", "Voir ma semaine"), "to": "/plan"}] + self.chips("why"))

    def h_privacy(self, text, plan):
        if not _re(text, r"\bprivacy\b", r"my (data|information|info|email|details)", r"personal (data|information|info)",
                   r"(do|does|will) (you|it|sobeys) (store|save|keep|sell|track)", r"\btracking\b", r"is (my|this) (data )?safe to",
                   r"confidentialite", r"mes (donnees|renseignements|informations)", r"courriel"):
            return None
        return self.say(self.pick(
            ("This is a demo, so nothing personal is kept. The sign-in never sends your email or password anywhere, your account has a random id, "
             "and it's deleted after a day. The planner only uses your answers to the 10 questions.",
             "C'est une démo, alors rien de personnel n'est conservé. La connexion n'envoie jamais votre courriel ni votre mot de passe, votre compte a un "
             "identifiant au hasard, et il est supprimé après une journée. Le planificateur n'utilise que vos réponses aux 10 questions."),
            ("Short version: nothing identifying is saved. Your email and password stay in your browser, and this demo account disappears after a day.",
             "En bref : rien qui vous identifie n'est enregistré. Votre courriel et votre mot de passe restent dans votre navigateur, et ce compte de démo "
             "disparaît après une journée."),
        ), self.rotating_chips())

    def h_who(self, text, plan):
        if not _re(text, r"who (made|built|created|designed|owns|runs)", r"who are you", r"what are you", r"are you (an? )?(ai|bot|robot|human|real person)",
                   r"is (this|it) (real|official|sobeys|live)", r"is this a (real|sobeys)", r"qui (a fait|a cree|es-tu|etes-vous)", r"es-tu (une|un) (ia|robot)"):
            return None
        return self.say(self.t(
            "I'm the assistant inside Family Table, a concept prototype developed for Sobeys Inc. It isn't an official Sobeys service yet: "
            "store locations are real, but prices, deals and households are sample data. My answers come from your actual plan, "
            "and allergy checks always come from verified product data, never from a guess.",
            "Je suis l'assistant de Family Table, un prototype conceptuel développé pour Sobeys inc. Ce n'est pas encore un service officiel de Sobeys : "
            "l'emplacement des magasins est réel, mais les prix, les aubaines et les foyers sont des données d'exemple. Mes réponses viennent de votre plan, "
            "et les vérifications d'allergies viennent toujours de données vérifiées, jamais d'une supposition."), self.rotating_chips())

    def h_free(self, text, plan):
        if not _re(text, r"\b(is it|is this|it.?s) free\b", r"\bfree to use\b", r"\bsubscription\b", r"\bpay (for|to use)\b", r"how much (is|does) (the app|it cost to use|this cost)",
                   r"\bgratuit", r"\babonnement\b"):
            return None
        return self.say(self.t(
            "It's free. The idea is that Sobeys offers it to shoppers: you save on deals, and your store sells more of what's fresh before it goes to waste.",
            "C'est gratuit. L'idée, c'est que Sobeys l'offre à sa clientèle : vous économisez grâce aux aubaines, et votre épicerie écoule ses produits frais avant qu'ils soient gaspillés."),
            self.rotating_chips())

    def h_language(self, text, plan):
        if not _re(text, r"\b(in |en )?(french|francais|english|anglais)\b"):
            return None
        return self.say(self.t(
            "Use the EN / FR switch at the top of any page. Recipes, your list and my answers all switch to Canadian French.",
            "Utilisez le bouton EN / FR en haut de chaque page. Les recettes, votre liste et mes réponses passent toutes en français ou en anglais."))

    def h_edit(self, text, plan):
        steps = {"budget": 1, "allerg": 3, "diet": 4, "vegetarian": 4, "household": 0, "people": 0, "kids": 0, "store": 8,
                 "taste": 5, "cook time": 6, "time": 6, "priorit": 9}
        if not _re(text, r"\b(change|update|edit|set|raise|lower|increase|decrease|adjust|modify|add an?)\b.*\b(budget|allerg|diet|vegetarian|household|people|kids|store|taste|cook time|priorit|answers)",
                   r"\b(modifier|changer)\b.*\b(budget|allergie|regime|foyer|epicerie|reponses)"):
            return None
        step = next((v for k, v in steps.items() if k in text), 0)
        for fr_k, v in (("allergie", 3), ("regime", 4), ("foyer", 0), ("epicerie", 8), ("budget", 1)):
            if fr_k in text:
                step = v
        return self.say(self.t("Sure. Change that answer and your week re-plans automatically.",
                               "Bien sûr. Modifiez cette réponse et votre semaine se replanifie automatiquement."),
                        [{"label": self.t("Change it", "La modifier"), "to": f"/setup?step={step}"}])

    # ------------------------------------------------------------------ about this week
    def h_savings(self, text, plan):
        if not _re(text, r"how much (am i|do i|will i|are we|did i) (sav|get back)", r"\bsavings?\b", r"\bsaving\b", r"economi[sz]", r"combien (j.|je |est-ce que j.)econom"):
            return None
        w = self.week()
        if not w:
            return None
        best = max(w["meals"] + w["extras"], key=lambda m: sum(1 for r in m["reasons"] if r["kind"] in ("markdown", "flyer", "scene_plus")), default=None)
        best_en = f" The biggest help is {best['recipe']['title']}, built around this week's deals." if best else ""
        best_fr = f" Le plat qui aide le plus : {best['recipe']['title']}, bâti autour des aubaines de la semaine." if best else ""
        pct = round(100 * w["savings"] / w["regular_cost"]) if w["regular_cost"] else 0
        return self.say(self.pick(
            (f"You're saving {self.m(w['savings'])} this week, about {pct}% off regular prices ({self.m(w['regular_cost'])} down to {self.m(w['total_cost'])}).{best_en}",
             f"Vous économisez {self.m(w['savings'])} cette semaine, environ {pct} % des prix courants ({self.m(w['regular_cost'])} ramenés à {self.m(w['total_cost'])}).{best_fr}"),
            (f"{self.m(w['savings'])} saved: the same groceries would cost {self.m(w['regular_cost'])} at regular price.{best_en}",
             f"{self.m(w['savings'])} d'économies : les mêmes produits coûteraient {self.m(w['regular_cost'])} au prix courant.{best_fr}"),
        ), [{"label": self.t("Open budgeting", "Voir le budget"), "to": "/budget"}] + self.chips("deals"))

    def h_scene(self, text, plan):
        if not _re(text, r"scene\s?\+?", r"\bpoints?\b"):
            return None
        w = self.week()
        pts = w.get("est_points", 0) if w else 0
        return self.say(self.t(
            f"This week's list should earn about {pts} Scene+ points. Scene+ bonus offers count as deals when I plan, so a meal built around one "
            f"can win over a slightly cheaper one.",
            f"La liste de cette semaine devrait vous rapporter environ {pts} points Scène+. Les offres Scène+ comptent comme des aubaines quand je planifie : "
            f"un repas bâti autour d'une offre peut l'emporter sur un repas un peu moins cher."), self.chips("deals", "save"))

    def h_voila(self, text, plan):
        if not _re(text, r"voila", r"\bdeliver", r"\border (it )?online\b", r"\bpick ?up\b", r"\bcurbside\b", r"livraison", r"commander en ligne", r"cueillette"):
            return None
        w = self.week()
        n = w["list_count"] if w else 0
        return self.say(self.t(
            f"Your whole list ({n} items) can go straight into a Voilà by Sobeys cart for delivery or pickup in one tap. In this prototype the cart is a preview.",
            f"Toute votre liste ({n} articles) peut aller directement dans un panier Voilà par Sobeys, pour la livraison ou la cueillette, en un seul geste. "
            f"Dans ce prototype, le panier est un aperçu."), [{"label": self.t("Open the Voilà cart", "Ouvrir le panier Voilà"), "to": "/voila"}])

    def h_store(self, text, plan):
        if not _re(text, r"\bmy store\b", r"which store", r"\bstore hours\b", r"\bwhat time\b.*\b(open|close)", r"\b(open|close)s? (at|until)\b",
                   r"closest store", r"near(est|by)? (me|store)", r"where (do|should) i shop", r"mon (epicerie|magasin)", r"quelle epicerie", r"heures d.ouverture"):
            return None
        store = self.s.get(Store, self.h.store_id)
        city = self.s.get(City, store.city_id)
        return self.say(self.t(
            f"You're shopping at {store.name.replace(' (Demo)', '')} in {city.name}" + (f", open {store.hours}" if store.hours else "") + ". All your prices and deals come from that store. "
            f"You can switch stores in your answers, or browse every Empire store on the map.",
            f"Vous magasinez chez {store.name.replace(' (Demo)', '')}, à {city.name}" + (f", ouvert {store.hours}" if store.hours else "") + ". Tous vos prix et vos aubaines viennent de cette épicerie. "
            f"Vous pouvez changer d'épicerie dans vos réponses, ou voir tous les magasins Empire sur la carte."),
            [{"label": self.t("Change store", "Changer d'épicerie"), "to": "/setup?step=8"}, {"label": self.t("All stores", "Tous les magasins"), "to": "/stores"}])

    def h_recipe(self, text, plan):
        asks = _re(text, r"how (do|to|can|should) (i |we |you )?(make|cook|prepare|bake)", r"recipe (for|of)", r"\bingredients?\b", r"what.?s in (the |my )?",
                   r"\bsteps?\b", r"\binstructions?\b", r"\brecette\b", r"comment (faire|preparer|cuisiner)", r"qu.est-ce qu.il y a dans")
        if not asks and _re(text, r"\bsafe", r"allerg", r"contain", r"\bsans\b", r"securitaire", r"\bswap", r"\bchange", r"remplace"):
            return None  # "is the chowder safe for milk?" is an allergy question, "swap the chowder" a swap
        r = self.find_recipe(text)
        if not r or not (asks or len(text.split()) <= 6):
            return None
        steps = [s for s in (RECIPES_FR.get(r.key, ("", r.steps))[1] if self.fr else r.steps).split("\n") if s.strip()]
        names = []
        for ri in self.s.exec(select(RecipeIngredient).where(RecipeIngredient.recipe_id == r.id)).all():
            p = self.s.get(Product, ri.product_id)
            names.append(p.name)
        ing = ", ".join(names[:6]) + ("…" if len(names) > 6 else "")
        w = self.week()
        when = None
        if w:
            for m_ in w["meals"]:
                if m_["recipe"]["id"] == r.id:
                    when = m_["day"]
        when_en = f" It's on your plan for {self.day_name(when)}." if when is not None else ""
        when_fr = f" Il est prévu {self.day_name(when)}." if when is not None else ""
        en = f"{r.title}: {r.cook_min} minutes. You'll need {ing}. Start like this: {steps[0]} {steps[1] if len(steps) > 1 else ''}".strip() + when_en
        fr = f"{self.title(r)} : {r.cook_min} minutes. Il vous faut : {ing}. Pour commencer : {steps[0]} {steps[1] if len(steps) > 1 else ''}".strip() + when_fr
        return self.say(self.t(en, fr), [{"label": self.t("Full recipe", "Recette complète"), "to": f"/recipe/{r.id}"}])

    def h_quick(self, text, plan):
        if not _re(text, r"\b(quick|quickest|fast|fastest|easy|easiest|short on time|busy|no time|in a hurry|under \d+ ?min)",
                   r"\b(rapide|vite|facile|presse|pas le temps)"):
            return None
        w = self.week()
        if not w or not w["meals"]:
            return None
        fastest = min(w["meals"], key=lambda m_: m_["recipe"]["cook_min"])
        slow = max(w["meals"], key=lambda m_: m_["recipe"]["cook_min"])
        return self.say(self.pick(
            (f"Your quickest dinner is {fastest['recipe']['title']} on {self.day_name(fastest['day'])}, ready in {fastest['recipe']['cook_min']} minutes. "
             f"The longest is {slow['recipe']['title']} at {slow['recipe']['cook_min']}. Want me to swap that one for something faster?",
             f"Votre souper le plus rapide : {fastest['recipe']['title']}, {self.day_name(fastest['day'])}, prêt en {fastest['recipe']['cook_min']} minutes. "
             f"Le plus long : {slow['recipe']['title']}, {slow['recipe']['cook_min']} minutes. Voulez-vous que je le remplace par un plat plus rapide?"),
            (f"For a busy night, go with {fastest['recipe']['title']} ({fastest['recipe']['cook_min']} min). Every dinner this week fits your "
             f"{self.h.max_cook_min}-minute limit; you can lower it in your answers.",
             f"Pour un soir pressé, choisissez {fastest['recipe']['title']} ({fastest['recipe']['cook_min']} min). Tous vos soupers respectent votre limite de "
             f"{self.h.max_cook_min} minutes; vous pouvez la réduire dans vos réponses."),
        ), [{"label": self.t(f"Swap {self.day_name(slow['day'])}", f"Changer {self.day_name(slow['day'])}"), "do": f"swap:{slow['day']}"},
            {"label": self.t("Lower my cook time", "Réduire le temps de cuisson"), "to": "/setup?step=6"}])

    def _flagged(self, flag: str) -> list:
        w = self.week()
        if not w:
            return []
        return [m_ for m_ in w["meals"] if m_["recipe"].get(flag)]

    def h_kids(self, text, plan):
        if not _re(text, r"\bkids?\b", r"\bchild(ren)?\b", r"\bpicky\b", r"\btoddler", r"\benfants?\b", r"\bdifficile"):
            return None
        kid = self._flagged("kid_friendly")
        w = self.week()
        if not w:
            return None
        names = ", ".join(f"{m_['recipe']['title']} ({self.day_name(m_['day'])[:3]})" for m_ in kid[:4])
        return self.say(self.t(
            (f"All {len(kid)} dinners this week are kid-approved, including {names}. " if kid and len(kid) == len(w['meals']) else f"{len(kid)} of your {len(w['meals'])} dinners are kid-approved: {names or 'none yet'}. ")
            + ("Tell me the day of one they won't eat and I'll swap it." if kid else "Say \"swap\" and a day, and I'll find something friendlier."),
            (f"Les {len(kid)} soupers de la semaine sont approuvés par les enfants, dont {names}. " if kid and len(kid) == len(w['meals']) else f"{len(kid)} de vos {len(w['meals'])} soupers sont approuvés par les enfants : {names or 'aucun pour l’instant'}. ")
            + ("Dites-moi le jour d'un plat qu'ils ne mangeront pas et je le remplace." if kid else "Dites « change » et un jour, et je trouve un plat plus simple.")),
            self.chips("quick"))

    def h_healthy(self, text, plan):
        if not _re(text, r"\bhealth(y|ier)?\b", r"\bnutriti", r"\bvegg?(ie|etable)s?\b", r"\bbalanced\b", r"\bsante\b", r"\blegumes?\b", r"\bequilibr"):
            return None
        good = self._flagged("healthy")
        w = self.week()
        if not w:
            return None
        names = ", ".join(m_["recipe"]["title"] for m_ in good[:3])
        return self.say(self.t(
            f"{len(good)} of {len(w['meals'])} dinners are on the lighter, veg-forward side{': ' + names if names else ''}. "
            f"If healthy eating matters most, pick it as a priority in your answers and it'll break ties toward those meals. "
            f"I don't give nutrition or medical advice, though.",
            f"{len(good)} de vos {len(w['meals'])} soupers sont plus légers et riches en légumes{' : ' + names if names else ''}. "
            f"Si manger sainement compte le plus, choisissez cette priorité dans vos réponses. Je ne donne toutefois pas de conseils de nutrition ni de conseils médicaux."),
            [{"label": self.t("Set my priorities", "Choisir mes priorités"), "to": "/setup?step=9"}])

    def h_veg(self, text, plan):
        if not _re(text, r"\bvegetarian\b", r"\bvegan\b", r"\bmeatless\b", r"\bplant.based\b", r"\bno meat\b", r"\bvegetarien", r"\bvegetalien", r"sans viande"):
            return None
        diets = self.h.diet_set()
        w = self.week()
        if diets & {"vegetarian", "vegan"}:
            return self.say(self.t("Your household is set to vegetarian, so every meal this week is meat-free and checked against verified product data.",
                                   "Votre foyer est végétarien : chaque repas de la semaine est sans viande et vérifié avec des données vérifiées."))
        meatless = ("vegetarian", "legume", "tofu", "egg")
        veg = [m_ for m_ in (w["meals"] if w else []) if m_["recipe"].get("protein") in meatless]
        names = ", ".join(m_["recipe"]["title"] for m_ in veg[:3])
        ideas = []
        if not veg:  # meat-free dinners that fit this household at their store this week
            from .planner.catalog import load_catalog, profile_of
            from .planner.engine import portion_cost, resolve
            cat = load_catalog(self.s, self.s.get(Store, self.h.store_id))
            prof = profile_of(self.h, self.s)
            for r in cat.recipes.values():
                if r.meal == "dinner" and r.protein in meatless:
                    rr, _ = resolve(r, cat, prof)
                    if rr:
                        ideas.append((portion_cost(rr), r))
            ideas = [r for _, r in sorted(ideas, key=lambda x: x[0])]
        shown = list(dict.fromkeys((self.title(r) if self.fr else r.title) for r in ideas))[:3]
        idea_names = ", ".join(shown)
        return self.say(self.t(
            (f"{len(veg)} dinners this week are already meat-free: {names}. " if veg else
             (f"None this week, but the best-value meat-free dinners at your store are {idea_names}. " if ideas else ""))
            + "To make the whole week vegetarian, choose it under \"way of eating\" in your answers and I'll re-plan.",
            (f"{len(veg)} soupers de la semaine sont déjà sans viande : {names}. " if veg else
             (f"Aucun cette semaine, mais les soupers sans viande les plus économiques à votre épicerie sont : {idea_names}. " if ideas else ""))
            + "Pour une semaine entièrement végétarienne, choisissez-le dans vos réponses et je replanifie."),
            [{"label": self.t("Go vegetarian", "Passer au végétarien"), "to": "/setup?step=4"}])

    def h_waste(self, text, plan):
        if not _re(text, r"\bwaste", r"\bleft.?overs?\b", r"\bleft over\b", r"\breuse", r"\bthrow(ing)? (out|away)", r"gaspill", r"\brestes\b"):
            return None
        w = self.week()
        if not w:
            return None
        reuse = [m_ for m_ in w["meals"] if any(r["kind"] == "reuse" for r in m_["reasons"])]
        names = ", ".join(m_["recipe"]["title"] for m_ in reuse[:3])
        return self.say(self.pick(
            (f"I plan the week as a whole, so packs get used up: {len(reuse)} dinners reuse ingredients from earlier in the week"
             + (f" ({names})" if names else "") + ". I also buy the smallest pack that works, and count your pantry staples so you don't buy them twice.",
             f"Je planifie la semaine au complet pour que les formats soient utilisés jusqu'au bout : {len(reuse)} soupers réutilisent des ingrédients du début de la semaine"
             + (f" ({names})" if names else "") + ". J'achète aussi le plus petit format qui convient et je tiens compte de votre garde-manger."),
            (f"Less waste is built in: {len(reuse)} meals share ingredients, and same-day markdowns get planned first so food that's about to go gets eaten.",
             f"Moins de gaspillage, c'est prévu : {len(reuse)} repas partagent des ingrédients, et les rabais du jour sont planifiés en premier pour que rien ne se perde."),
        ), self.chips("save"))

    def h_extremes(self, text, plan):
        cheap = _re(text, r"\bcheapest\b", r"\bleast expensive\b", r"\bmoins cher (repas|souper)", r"\ble (repas|souper) le moins cher")
        dear = _re(text, r"\bmost expensive\b", r"\bpriciest\b", r"\ble plus cher\b")
        if not (cheap or dear):
            return None
        w = self.week()
        if not w or not w["meals"]:
            return None
        lo = min(w["meals"], key=lambda m_: m_["cost"])
        hi = max(w["meals"], key=lambda m_: m_["cost"])
        if dear:
            return self.say(self.t(
                f"Your priciest dinner is {hi['recipe']['title']} on {self.day_name(hi['day'])} at {self.m(hi['cost'])}. Want a cheaper one that day?",
                f"Votre souper le plus cher : {hi['recipe']['title']}, {self.day_name(hi['day'])}, à {self.m(hi['cost'])}. Voulez-vous un plat moins cher ce jour-là?"),
                [{"label": self.t("Swap it", "Le changer"), "do": f"swap:{hi['day']}"}])
        return self.say(self.t(
            f"Your best-value dinner is {lo['recipe']['title']} on {self.day_name(lo['day'])}: {self.m(lo['cost'])} for the whole table.",
            f"Votre souper le plus économique : {lo['recipe']['title']}, {self.day_name(lo['day'])}, {self.m(lo['cost'])} pour toute la table."),
            [{"label": self.t("See the recipe", "Voir la recette"), "to": f"/recipe/{lo['recipe']['id']}"}])

    # ------------------------------------------------------------------ fallback
    def smart_fallback(self, text: str) -> dict:
        out = self.h_recipe(text + " recipe for", None)
        if out:
            return out
        return self.say(self.pick(
            ("I'm not sure I caught that. I'm best at your week: what's for a day, swapping a dinner, your budget and savings, deals, "
             "allergy checks, or how Family Table works.",
             "Je ne suis pas certain d'avoir compris. Je m'y connais surtout en votre semaine : le menu d'un jour, remplacer un souper, votre budget, "
             "les aubaines, les allergies, ou le fonctionnement de Family Table."),
            ("Hmm, that one's outside what I know. Try asking about a day (\"what's Thursday?\"), a dish (\"how do I make the chowder?\") or your money "
             "(\"how much am I saving?\").",
             "Hum, ça dépasse ce que je sais. Essayez un jour (« c'est quoi jeudi? »), un plat (« comment faire la chaudrée? ») ou votre argent "
             "(« combien j'économise? »)."),
            ("I can't answer that one, but here are a few things I'm good at.",
             "Je ne peux pas répondre à celle-là, mais voici ce que je fais bien."),
        ), self.rotating_chips())

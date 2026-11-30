"""AI plan summary ("Your week at a glance").

Scope is deliberately narrow: Claude only writes a friendly summary of a plan the deterministic
engine already built. It never decides prices, safety or which meals are chosen. We send no
personal identifiers (no name, email or location finer than the city), only the plan facts.
If no Anthropic credential is configured, or the call fails, a template summary is used instead.
"""
from __future__ import annotations

import logging

import anthropic

from .config import AI_ENABLED, AI_MODEL

log = logging.getLogger(__name__)

SYSTEM = (
    "You write the 'Your week at a glance' blurb for a Maritime grocery meal-planning app. "
    "Write 3 short sentences in a warm, practical, plain-Canadian-English voice, then one line that "
    "starts with 'Tip:' giving a single prep or leftovers tip that fits this exact plan. "
    "Mention real numbers from the facts (savings, budget room, a standout meal or deal). "
    "Never invent prices, deals, allergens or health claims beyond the facts given, and never give "
    "medical or allergy advice: allergy checks are handled by the app. No markdown, no emoji, under 90 words."
)

# Same job, written in Atlantic Canadian French when the site is in French.
SYSTEM_FR = SYSTEM + (
    " Write the whole blurb in natural Canadian French as spoken in Atlantic Canada, not a word-for-word "
    "translation: dinner is 'souper', lunch is 'dîner', breakfast is 'déjeuner'. Write amounts as 12,50 $ "
    "and percentages as 30 %. The tip line starts with 'Astuce :' instead of 'Tip:'."
)


def _facts(plan: dict) -> str:
    lines = [
        f"Household: {plan['household']['adults']} adults, {plan['household']['kids']} kids; "
        f"city: {plan['store']['city']}; store banner: {plan['store']['banner']}",
        f"Weekly budget: ${plan['budget']:.2f}; plan total: ${plan['total_cost']:.2f}; "
        f"regular price would be ${plan['regular_cost']:.2f}; est. Scene+ points: {plan['est_points']}",
        f"Over budget: {plan['over_budget']}",
        f"Household priorities: {', '.join(plan['household']['priorities']) or 'none given'}",
        f"Allergies screened (handled by the app): {', '.join(plan['household']['allergens']) or 'none'}",
        "Meals:",
    ]
    for m in plan["meals"]:
        lines.append(f"- {m['day_name']}: {m['recipe']['title']} (${m['cost']:.2f}, {m['recipe']['cook_min']} min). "
                     f"Why: {'; '.join(r['text'] for r in m['reasons'][:4])}")
    return "\n".join(lines)


def template_summary(plan: dict) -> str:
    saved = plan["regular_cost"] - plan["total_cost"]
    room = plan["budget"] - plan["total_cost"]
    meals = plan["meals"]
    first = meals[0]["recipe"]["title"] if meals else "your first dinner"
    md = next((m for m in meals if any(r["kind"] == "markdown" for r in m["reasons"])), None)
    reuse = sum(1 for m in meals if any(r["kind"] == "reuse" for r in m["reasons"]))
    s1 = f"{len(meals)} dinners for ${plan['total_cost']:.2f}, saving ${saved:.2f} on this week's deals"
    s1 += f" with ${room:.2f} of budget to spare." if room >= 0 else f", about ${-room:.2f} over your budget."
    s2 = (f"{md['day_name']}'s {md['recipe']['title']} uses a same-day markdown, so it's planned first."
          if md else f"You start the week with {first}.")
    s3 = (f"{reuse} meal{'s' if reuse != 1 else ''} reuse ingredients you've already bought, so less ends up in the bin."
          if reuse else "Every ingredient is bought in the smallest pack that works.")
    tip = "Tip: cook a double batch of rice early in the week and use it again in a later dinner." \
        if any("rice" in str(m["recipe"]).lower() for m in meals) else \
        "Tip: wash and chop your vegetables when you get home so weeknight dinners go faster."
    return f"{s1} {s2} {s3}\n{tip}"


def ai_summary(plan: dict, lang: str = "en") -> tuple[str, str]:
    """Returns (text, source) where source is 'ai' or 'template'. lang='fr' asks for French."""
    if not AI_ENABLED:
        return template_summary(plan), "template"
    try:
        client = anthropic.Anthropic(timeout=45.0, max_retries=1)
        response = client.beta.messages.create(
            model=AI_MODEL,
            max_tokens=1024,
            system=SYSTEM_FR if lang == "fr" else SYSTEM,
            output_config={"effort": "low"},
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
            messages=[{"role": "user", "content": "Plan facts:\n" + _facts(plan)}],
        )
        if response.stop_reason == "refusal":
            return template_summary(plan), "template"
        text = "".join(b.text for b in response.content if b.type == "text").strip()
        return (text, "ai") if text else (template_summary(plan), "template")
    except anthropic.AuthenticationError:
        log.info("No valid Anthropic credential; using template summary")
    except anthropic.RateLimitError:
        log.warning("Claude rate limited; using template summary")
    except anthropic.APIStatusError as e:
        log.warning("Claude API error %s; using template summary", e.status_code)
    except anthropic.APIConnectionError:
        log.warning("Could not reach the Claude API; using template summary")
    except Exception as e:  # missing credentials raise a plain error at client construction
        log.info("AI summary unavailable (%s); using template summary", type(e).__name__)
    return template_summary(plan), "template"

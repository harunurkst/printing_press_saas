"""The texts on the public site that a press may reword, by their key in messages/*.json.

Keep in step with `TEXT_FIELDS` in frontend/src/features/website/texts.ts.
"""

LANGUAGES = ("en", "bn")
MAX_TEXT_LENGTH = 500

TEXT_KEYS: tuple[str, ...] = (
    "landing.hero.eyebrow",
    "landing.hero.title",
    "landing.hero.subtitle",
    "landing.hero.primaryCta",
    "landing.hero.secondaryCta",
    "landing.facts.designers",
    "landing.facts.printing",
    "landing.facts.finishing",
    "landing.products.title",
    "landing.products.subtitle",
    "landing.services.title",
    "landing.services.subtitle",
    "landing.services.design.title",
    "landing.services.design.description",
    "landing.services.printing",
    "landing.services.finishing",
    "landing.contact.title",
    "landing.contact.subtitle",
    "landing.contact.address",
    "footer.tagline",
)

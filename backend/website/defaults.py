# ruff: noqa: E501  (texts are copied word for word from the message files)
"""The website a press starts with: what the public site showed before it could be edited.

Plain data, also read by migration 0002, so only add to it; don't import models here.
Photo keys name files bundled with the frontend (frontend/src/features/landing/builtinImages.ts).
"""

SITE_NAME = "Al Karim Printers"
PHONES = ["01306811751", "01858719797", "01627770518"]
DESIGNER_COUNT = 7

# Every text as the site said it, so the editor opens with the real words in each box.
TEXTS = {
    "en": {
        "landing.hero.eyebrow": "Design · Printing · Finishing",
        "landing.hero.title": "Everything you need printed, under one roof.",
        "landing.hero.subtitle": "Banners to visiting cards, stickers to crests. Bring your idea; we design it, print it and finish it.",
        "landing.hero.primaryCta": "Get a quote",
        "landing.hero.secondaryCta": "See what we make",
        "landing.facts.designers": "Experienced designers",
        "landing.facts.printing": "Printing methods",
        "landing.facts.finishing": "Finishing services",
        "landing.products.title": "What we make",
        "landing.products.subtitle": "For shops, offices, schools, madrasas, clinics and events.",
        "landing.services.title": "Our services",
        "landing.services.subtitle": "From the first design to the last cut.",
        "landing.services.design.title": "Design support",
        "landing.services.design.description": "{count} experienced designers prepare your artwork before it goes to print.",
        "landing.services.printing": "Printing",
        "landing.services.finishing": "Finishing",
        "landing.contact.title": "Have something to print?",
        "landing.contact.subtitle": "Bring your file, or just the idea. Tell us the size and quantity and we will give you a price.",
        "landing.contact.address": "Lane in front of the Fire Service, Kushtia",
        "footer.tagline": "Design, printing and finishing in one place.",
    },
    "bn": {
        "landing.hero.eyebrow": "ডিজাইন · প্রিন্টিং · ফিনিশিং",
        "landing.hero.title": "আপনার সব ছাপার কাজ, এক ছাদের নিচে।",
        "landing.hero.subtitle": "ব্যানার থেকে ভিজিটিং কার্ড, স্টিকার থেকে ক্রেস্ট। আপনি ধারণা দিন; আমরা ডিজাইন, প্রিন্ট ও ফিনিশিং করে দিই।",
        "landing.hero.primaryCta": "দর জানতে চান",
        "landing.hero.secondaryCta": "আমাদের পণ্য দেখুন",
        "landing.facts.designers": "অভিজ্ঞ ডিজাইনার",
        "landing.facts.printing": "ধরনের প্রিন্টিং",
        "landing.facts.finishing": "ধরনের ফিনিশিং",
        "landing.products.title": "আমরা যা তৈরি করি",
        "landing.products.subtitle": "দোকান, অফিস, স্কুল, মাদরাসা, ক্লিনিক ও অনুষ্ঠানের জন্য।",
        "landing.services.title": "আমাদের সেবা",
        "landing.services.subtitle": "প্রথম ডিজাইন থেকে শেষ কাটিং পর্যন্ত।",
        "landing.services.design.title": "ডিজাইন সাপোর্ট",
        "landing.services.design.description": "প্রিন্টের আগে {count} জন অভিজ্ঞ ডিজাইনার আপনার ডিজাইন তৈরি করে দেন।",
        "landing.services.printing": "প্রিন্টিং",
        "landing.services.finishing": "ফিনিশিং",
        "landing.contact.title": "কিছু ছাপাতে চান?",
        "landing.contact.subtitle": "ফাইল নিয়ে আসুন, অথবা শুধু ধারণাটি। সাইজ ও পরিমাণ জানান, আমরা দাম জানিয়ে দেব।",
        "landing.contact.address": "ফায়ার সার্ভিসের সামনের গলি, কুষ্টিয়া",
        "footer.tagline": "ডিজাইন, প্রিন্টিং ও ফিনিশিং এক জায়গায়।",
    },
}

# (name_en, name_bn, builtin_image, fit, white_background)
HERO = [
    ("Label roll", "লেবেল রোল", "label-rolls", "cover", False),
    ("Visiting card", "ভিজিটিং কার্ড", "visiting-card", "cover", False),
    ("Crest & trophy", "ক্রেস্ট ও ট্রফি", "crest", "cover", False),
]

CATEGORIES = [
    (
        ("Banners & posters", "ব্যানার ও পোস্টার"),
        [
            ("Cloth banner", "কাপড়ের ব্যানার", "cloth-banner", "contain", False),
            ("PVC banner", "পিভিসি ব্যানার", "pvc-banner", "contain", False),
            ("Mahfil poster", "মাহফিলের পোস্টার", "mahfil-poster", "cover", False),
            (
                "Election posters & campaign material",
                "নির্বাচনী পোস্টার ও প্রচারণার সামগ্রী",
                "election-poster",
                "cover",
                False,
            ),
        ],
    ),
    (
        ("Calendars & study materials", "ক্যালেন্ডার ও পড়াশোনার সামগ্রী"),
        [
            ("Annual calendar", "বাৎসরিক ক্যালেন্ডার", "annual-calendar", "cover", False),
            (
                "Ramadan calendar (sehri & iftar times)",
                "রমজানের ক্যালেন্ডার (সাহরি ও ইফতারের সময়সূচী)",
                "ramadan-calendar",
                "cover",
                False,
            ),
            (
                "School khata, notebooks & books",
                "স্কুল খাতা, নোটবুক ও বই",
                "school-khata",
                "contain",
                True,
            ),
        ],
    ),
    (
        ("Office & business printing", "অফিস ও ব্যবসার প্রিন্টিং"),
        [
            ("Visiting card", "ভিজিটিং কার্ড", "visiting-card", "cover", False),
            ("Cash memo", "ক্যাশ মেমো", "cash-memo", "cover", False),
            ("Bill book", "বিল বই", "bill-books", "cover", False),
            ("Leaflet", "লিফলেট", "leaflet", "cover", False),
            ("Prescription pad", "প্রেসক্রিপশন প্যাড", "prescription-pad", "cover", False),
            ("Doctor file", "ডাক্তার ফাইল", "doctor-file", "cover", False),
            ("ID card lanyard", "আইডি কার্ডের ফিতা (লেনিয়ার্ড)", "lanyards", "cover", False),
        ],
    ),
    (
        ("Stickers & labels", "স্টিকার ও লেবেল"),
        [
            (
                "Stickers, including die-cut",
                "স্টিকার (ডাই-কাট স্টিকারসহ)",
                "die-cut-sticker",
                "cover",
                False,
            ),
            ("Bottle label", "বোতলের লেবেল", "bottle-labels", "cover", False),
            ("Label roll", "লেবেল রোল", "label-rolls", "cover", False),
        ],
    ),
    (
        ("Crests, jerseys & gifts", "ক্রেস্ট, জার্সি ও উপহার"),
        [
            ("Crest & trophy", "ক্রেস্ট ও ট্রফি", "crest", "cover", False),
            ("Jersey", "জার্সি", "jersey", "cover", False),
            ("T-shirt", "টি-শার্ট", "t-shirt", "cover", False),
            ("Mug", "মগ", "mugs", "contain", True),
            ("Key ring", "কি-রিং", "key-rings", "cover", False),
            ("Lighting board", "লাইটিং বোর্ড", "", "cover", False),
        ],
    ),
]

# (name_en, name_bn)
PRINTING = [
    ("Digital printing", "ডিজিটাল প্রিন্টিং"),
    ("Cloth banner printing", "কাপড়ের ব্যানার প্রিন্টিং"),
    ("Offset printing (press)", "অফসেট প্রিন্টিং (প্রেস)"),
    ("Metal printing", "মেটাল প্রিন্টিং"),
]
FINISHING = [
    ("Paper cutting", "পেপার কাটিং"),
    ("Die-cutting", "ডাই-কাটিং"),
    ("Perforating", "পারফোরেটিং"),
    ("Lamination", "লেমিনেশন"),
    ("Binding", "বাইন্ডিং"),
]

MACHINES = [
    ("Digital printing", "ডিজিটাল প্রিন্টিং", "digital-printer", "contain", True),
    ("Paper cutting", "পেপার কাটিং", "paper-cutting-machine", "cover", True),
    ("Die-cutting", "ডাই-কাটিং", "die-cutting-machine", "contain", True),
    ("Perforating", "পারফোরেটিং", "perforating-machine", "contain", True),
]


def seed(org, *, Website, Category, Item) -> None:  # noqa: N803 (model classes)
    """Give `org` the starting website unless it has one. Takes the model classes so migration
    0002 can pass its historical models."""
    if Website.objects.filter(organization=org).exists():
        return
    Website.objects.create(
        organization=org,
        site_name=SITE_NAME,
        phones=PHONES,
        designer_count=DESIGNER_COUNT,
        texts=TEXTS,
    )

    def item(kind, position, row, category=None):
        name_en, name_bn, image, fit, white = row
        return Item(
            organization=org,
            kind=kind,
            category=category,
            name_en=name_en,
            name_bn=name_bn,
            builtin_image=image,
            fit=fit,
            white_background=white,
            position=position,
        )

    items = [item("hero", i, row) for i, row in enumerate(HERO)]
    for c, ((name_en, name_bn), products) in enumerate(CATEGORIES):
        category = Category.objects.create(
            organization=org, name_en=name_en, name_bn=name_bn, position=c
        )
        items += [item("product", i, row, category) for i, row in enumerate(products)]
    for kind, rows in (("printing", PRINTING), ("finishing", FINISHING)):
        items += [item(kind, i, (*row, "", "cover", False)) for i, row in enumerate(rows)]
    items += [item("machine", i, row) for i, row in enumerate(MACHINES)]
    Item.objects.bulk_create(items)

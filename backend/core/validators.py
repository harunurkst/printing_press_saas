import re

from django.core.exceptions import ValidationError

_BD_MOBILE = re.compile(r"^01[3-9]\d{8}$")


def normalize_mobile(raw: str | None) -> str:
    """Return a Bangladeshi mobile number as 01XXXXXXXXX, or raise ValidationError."""
    digits = re.sub(r"\D", "", raw or "")
    if digits.startswith("880"):
        digits = digits[2:]
    if not _BD_MOBILE.match(digits):
        raise ValidationError("Enter a valid 11-digit mobile number, e.g. 01712345678.")
    return digits

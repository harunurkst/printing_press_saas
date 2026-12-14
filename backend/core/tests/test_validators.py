import pytest
from django.core.exceptions import ValidationError

from core.validators import normalize_mobile


@pytest.mark.parametrize(
    "raw",
    ["01712345678", "+8801712345678", "8801712345678", "017-1234-5678", " 01712 345678 "],
)
def test_normalize_mobile_accepts_common_formats(raw):
    assert normalize_mobile(raw) == "01712345678"


@pytest.mark.parametrize("raw", ["", "0171234567", "017123456789", "01212345678", "abc", None])
def test_normalize_mobile_rejects_invalid(raw):
    with pytest.raises(ValidationError):
        normalize_mobile(raw)

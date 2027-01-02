import io

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image

from website.models import Item, ItemKind
from website.services import website_for


@pytest.fixture(autouse=True)
def media_root(settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path
    return tmp_path


@pytest.fixture
def photo():
    """photo(fmt="PNG") -> an uploadable picture file."""

    def _photo(fmt="PNG", name="picture.png"):
        buffer = io.BytesIO()
        Image.new("RGB", (4, 4), "red").save(buffer, format=fmt)
        return SimpleUploadedFile(name, buffer.getvalue(), content_type=f"image/{fmt.lower()}")

    return _photo


@pytest.fixture
def website(org):
    return website_for(org)


@pytest.fixture
def product(website, org):
    return Item.objects.filter(organization=org, kind=ItemKind.PRODUCT).first()

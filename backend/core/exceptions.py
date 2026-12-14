import logging

from django.db import IntegrityError
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import exception_handler

logger = logging.getLogger(__name__)


class BusinessError(Exception):
    """A business rule was violated. Raised by services, returned to the client as HTTP 400."""

    def __init__(self, message: str, field: str | None = None):
        super().__init__(message)
        self.message = message
        self.field = field


def api_exception_handler(exc, context):
    if isinstance(exc, BusinessError):
        data = {exc.field: [exc.message]} if exc.field else {"detail": exc.message}
        return Response(data, status=status.HTTP_400_BAD_REQUEST)
    if isinstance(exc, IntegrityError):
        # Serializers/services check uniqueness first; this only fires on a concurrent race.
        logger.warning("IntegrityError in %s: %s", context.get("view").__class__.__name__, exc)
        return Response(
            {"detail": "This record conflicts with an existing one. Reload and try again."},
            status=status.HTTP_409_CONFLICT,
        )
    return exception_handler(exc, context)

import logging

from django.core.management.base import BaseCommand, CommandError

from core.exports import send_daily_export
from core.models import Organization

logger = logging.getLogger(__name__)


class Command(BaseCommand):
    help = "Email every press its data export. Run once a day (deploy/send-daily-exports.sh)."

    def handle(self, *args, **opts):
        presses = Organization.objects.filter(
            is_active=True, backup_email_confirmed=True, backup_email_enabled=True
        )
        sent = failed = 0
        for org in presses:
            try:
                send_daily_export(org)
                sent += 1
            except Exception:
                # One press's failure must not stop the others. The id only: no personal data.
                logger.exception("Daily export failed for organization %s", org.pk)
                failed += 1
        self.stdout.write(f"Daily exports sent: {sent}, failed: {failed}")
        if failed:
            raise CommandError(f"{failed} daily export(s) failed; see the log.")

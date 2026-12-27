import logging

from django.core.management.base import BaseCommand, CommandError
from django.utils import timezone

from core.exports import backup_period, send_export
from core.models import Organization

logger = logging.getLogger(__name__)


class Command(BaseCommand):
    help = (
        "Email each press its backup: daily presses get today's data, weekly presses the "
        "week's on the weekly day. Run once a day (deploy/send-daily-exports.sh)."
    )

    def handle(self, *args, **opts):
        today = timezone.localdate()
        presses = Organization.objects.filter(
            is_active=True, backup_email_confirmed=True, backup_email_enabled=True
        )
        sent = failed = 0
        for org in presses:
            period = backup_period(org.backup_email_frequency, today)
            if period is None:
                continue
            try:
                send_export(org, *period)
                sent += 1
            except Exception:
                # One press's failure must not stop the others. The id only: no personal data.
                logger.exception("Backup export failed for organization %s", org.pk)
                failed += 1
        self.stdout.write(f"Backup emails sent: {sent}, failed: {failed}")
        if failed:
            raise CommandError(f"{failed} backup export(s) failed; see the log.")

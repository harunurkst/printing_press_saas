#!/bin/sh
# Emails each press its backup: the day's data, or the week's on Thursday for weekly presses
# (core/management/commands/send_daily_exports.py).
# Run once a day after closing time by cron (deploy/cron/alkarim-exports). Presses whose owner
# turned the email off in Settings are skipped by the command.
set -e
cd "$(dirname "$0")"
docker compose -f docker-compose.prod.yml exec -T app \
    python /app/backend/manage.py send_daily_exports

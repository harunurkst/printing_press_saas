#!/bin/sh
# Emails every press its own data export (core/management/commands/send_daily_exports.py).
# Run once a day from cron, after closing time, e.g.:  30 23 * * * /opt/alkarim/deploy/send-daily-exports.sh
set -e
cd "$(dirname "$0")"
docker compose -f docker-compose.prod.yml exec -T app \
    python /app/backend/manage.py send_daily_exports

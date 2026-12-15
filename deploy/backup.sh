#!/bin/sh
# Nightly database dump, kept for 14 days. Installed as a cron job by the server setup.
set -e
cd "$(dirname "$0")"
mkdir -p /var/backups/alkarim
docker compose -f docker-compose.prod.yml exec -T db pg_dump -U alkarim -Fc alkarim \
    > "/var/backups/alkarim/alkarim-$(date +%F).dump"
find /var/backups/alkarim -name 'alkarim-*.dump' -mtime +14 -delete

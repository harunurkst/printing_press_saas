#!/bin/sh
# Nightly database dump and website photos, kept for 14 days. Run by cron (deploy/cron/alkarim-backup).
set -e
cd "$(dirname "$0")"
mkdir -p /var/backups/alkarim
docker compose -f docker-compose.prod.yml exec -T db pg_dump -U alkarim -Fc alkarim \
    > "/var/backups/alkarim/alkarim-$(date +%F).dump"
# The website's uploaded photos, which are files, not database rows.
docker compose -f docker-compose.prod.yml exec -T app tar -C /app/backend -czf - media \
    > "/var/backups/alkarim/alkarim-media-$(date +%F).tar.gz"
find /var/backups/alkarim -name 'alkarim-*' -mtime +14 -delete

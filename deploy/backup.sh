#!/bin/sh
# Nightly database dump, kept for 14 days. Run by cron (deploy/cron/alkarim-backup).
set -e
cd "$(dirname "$0")"
mkdir -p /var/backups/alkarim
docker compose -f docker-compose.prod.yml exec -T db pg_dump -U alkarim -Fc alkarim \
    > "/var/backups/alkarim/alkarim-$(date +%F).dump"
find /var/backups/alkarim -name 'alkarim-*.dump' -mtime +14 -delete

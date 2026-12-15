#!/bin/sh
set -e
cd /app/backend
python manage.py migrate --noinput
# FlyNode has no shell: create the platform superuser from DJANGO_SUPERUSER_USERNAME/_PASSWORD
# when they are set. On later starts it already exists, so the error is expected and ignored.
if [ -n "$DJANGO_SUPERUSER_USERNAME" ]; then
    python manage.py createsuperuser --noinput || true
fi
gunicorn config.wsgi:application --bind 127.0.0.1:8000 --workers 3 --access-logfile - &
exec nginx -g 'daemon off;'

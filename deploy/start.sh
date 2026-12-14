#!/bin/sh
set -e
cd /app/backend
python manage.py migrate --noinput
gunicorn config.wsgi:application --bind 127.0.0.1:8000 --workers 3 --access-logfile - &
exec nginx -g 'daemon off;'

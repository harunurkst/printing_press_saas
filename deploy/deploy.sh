#!/bin/sh
# Pulls the latest code and rebuilds the app on the VPS. GitHub Actions runs this over SSH
# with a key that can run nothing else (forced command in root's authorized_keys).
# Migrations run when the app container starts (deploy/start.sh).
set -eu

# Wrapped in a function so sh reads it all before git reset rewrites this file.
main() {
    BRANCH="${DEPLOY_BRANCH:-main}"
    cd /opt/alkarim

    # One deploy at a time: a second push waits for the first to finish.
    exec 9>/var/lock/alkarim-deploy.lock
    flock 9

    git fetch --quiet origin "$BRANCH"
    # deploy/.env is git-ignored, so a hard reset never touches the server's secrets.
    git reset --quiet --hard "origin/$BRANCH"
    echo "Deploying $(git log --oneline -1)"

    cd deploy
    # Scheduled jobs live in the repo, so a fresh server gets them on its first deploy.
    install -m 644 cron/* /etc/cron.d/
    docker compose -f docker-compose.prod.yml up -d --build --remove-orphans
    docker image prune -f >/dev/null

    # Fail the deploy if the site does not come back within about a minute.
    DOMAIN=$(grep '^DOMAIN=' .env | cut -d= -f2)
    for _ in $(seq 1 30); do
        if curl -fsS -o /dev/null "https://$DOMAIN/api/v1/auth/csrf/"; then
            echo "Deployed and healthy"
            exit 0
        fi
        sleep 2
    done
    echo "Site did not respond after deploy" >&2
    docker compose -f docker-compose.prod.yml logs --tail 50 app >&2
    exit 1
}

main "$@"

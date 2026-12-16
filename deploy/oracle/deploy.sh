#!/usr/bin/env bash
#
# Update VedaSetu BizSuite on the server to the latest commit of its branch:
#   sudo bash /var/www/bizsuite/deploy/oracle/deploy.sh
#
# setup.sh also calls this (with --no-pull) for the first build.
#
set -euo pipefail

APP_DIR=/var/www/bizsuite
APP_USER=$(stat -c %U "$APP_DIR")
PULL=1
[[ "${1:-}" == "--no-pull" ]] && PULL=0

[[ $EUID -eq 0 ]] || { echo "Run with sudo." >&2; exit 1; }
cd "$APP_DIR"
as_app() { sudo -u "$APP_USER" "$@"; }

as_app php artisan down --retry=15 2>/dev/null || true
trap 'as_app php artisan up' EXIT

if [[ $PULL -eq 1 ]]; then
    BRANCH=$(as_app git rev-parse --abbrev-ref HEAD)
    echo "==> Pulling $BRANCH"
    as_app git fetch --quiet origin "$BRANCH"
    as_app git reset --hard "origin/$BRANCH"
fi

echo "==> Installing dependencies"
as_app composer install --no-dev --optimize-autoloader --no-interaction
as_app npm ci --no-audit --no-fund
as_app npm run build

echo "==> Migrating the database"
as_app php artisan migrate --force
# Keep the permission list and built-in roles current (safe to re-run).
as_app php artisan db:seed --class=RoleSeeder --force

echo "==> Caching config, routes and views"
as_app php artisan optimize

# The web server (www-data) writes logs, sessions files, cache and uploads.
chown -R "$APP_USER":www-data storage bootstrap/cache
chmod -R ug+rwX storage bootstrap/cache

systemctl reload php8.3-fpm
systemctl restart bizsuite-queue 2>/dev/null || true

echo "==> Deployed $(as_app git log -1 --format='%h %s')"

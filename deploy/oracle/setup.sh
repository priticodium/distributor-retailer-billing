#!/usr/bin/env bash
#
# One-time setup of VedaSetu BizSuite on a fresh Oracle Cloud "Always Free"
# Ubuntu 24.04 server (Ampere A1 or AMD micro). Safe to run again.
#
# Run from the cloned repo on the server:
#   sudo bash deploy/oracle/setup.sh --email you@example.com [--domain billing.example.com] [--branch master]
#
# Without --domain, the site is served at https://<public-ip-with-dashes>.sslip.io
# (sslip.io is a free public DNS service that maps that name to your IP).
#
set -euo pipefail

APP_DIR=/var/www/bizsuite
APP_USER=${SUDO_USER:-ubuntu}
DB_NAME=bizsuite
DB_USER=bizsuite
BRANCH=master
DOMAIN=""
EMAIL=""
REPO_URL=https://github.com/priticodium/distributor-retailer-billing.git

while [[ $# -gt 0 ]]; do
    case "$1" in
        --domain) DOMAIN="$2"; shift 2 ;;
        --email) EMAIL="$2"; shift 2 ;;
        --branch) BRANCH="$2"; shift 2 ;;
        --repo) REPO_URL="$2"; shift 2 ;;
        *) echo "Unknown option: $1" >&2; exit 1 ;;
    esac
done

[[ $EUID -eq 0 ]] || { echo "Run with sudo." >&2; exit 1; }
[[ -n "$EMAIL" ]] || { echo "Pass --email (used for the HTTPS certificate notices)." >&2; exit 1; }

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
step() { echo; echo "==> $*"; }

# ── Domain ─────────────────────────────────────────────────────────────────
if [[ -z "$DOMAIN" ]]; then
    PUBLIC_IP=$(curl -fsS https://ifconfig.me || curl -fsS https://api.ipify.org)
    DOMAIN="${PUBLIC_IP//./-}.sslip.io"
fi
echo "Site will be served at https://$DOMAIN"

# ── Swap (the 1 GB AMD micro shape needs it to build the frontend) ─────────
if [[ $(free -m | awk '/^Mem:/{print $2}') -lt 2000 && ! -f /swapfile ]]; then
    step "Adding 2 GB swap"
    fallocate -l 2G /swapfile
    chmod 600 /swapfile
    mkswap /swapfile
    swapon /swapfile
    echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

# ── Packages ───────────────────────────────────────────────────────────────
step "Installing PHP 8.3, Nginx, MySQL, Composer"
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y \
    nginx mysql-server git unzip curl ca-certificates gnupg cron \
    php8.3-fpm php8.3-cli php8.3-mysql php8.3-mbstring php8.3-xml php8.3-curl \
    php8.3-zip php8.3-bcmath php8.3-intl php8.3-gd \
    composer certbot python3-certbot-nginx iptables-persistent

# Vite 7 needs Node 20.19+; Ubuntu 24.04 ships 18, so use NodeSource's signed repo.
if ! command -v node >/dev/null || [[ $(node -v | cut -d. -f1 | tr -d v) -lt 20 ]]; then
    step "Installing Node.js 22"
    install -d -m 0755 /etc/apt/keyrings
    curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key \
        | gpg --dearmor --yes -o /etc/apt/keyrings/nodesource.gpg
    echo "deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_22.x nodistro main" \
        > /etc/apt/sources.list.d/nodesource.list
    apt-get update -y
    apt-get install -y nodejs
fi

# ── Firewall: Oracle's Ubuntu image rejects everything but SSH in iptables ─
step "Opening ports 80 and 443"
for port in 80 443; do
    if ! iptables -C INPUT -m state --state NEW -p tcp --dport "$port" -j ACCEPT 2>/dev/null; then
        # Insert above the image's catch-all REJECT rule, if it has one.
        reject_line=$(iptables -L INPUT --line-numbers -n | awk '$2 == "REJECT" {print $1; exit}')
        if [[ -n "$reject_line" ]]; then
            iptables -I INPUT "$reject_line" -m state --state NEW -p tcp --dport "$port" -j ACCEPT
        else
            iptables -A INPUT -m state --state NEW -p tcp --dport "$port" -j ACCEPT
        fi
    fi
done
netfilter-persistent save

# ── Database ───────────────────────────────────────────────────────────────
step "Creating MySQL database"
ENV_FILE="$APP_DIR/.env"
if [[ -f "$ENV_FILE" ]] && grep -q '^DB_PASSWORD=.\+' "$ENV_FILE"; then
    DB_PASS=$(grep '^DB_PASSWORD=' "$ENV_FILE" | cut -d= -f2-)
else
    DB_PASS=$(openssl rand -hex 24)
fi
mysql <<SQL
CREATE DATABASE IF NOT EXISTS \`$DB_NAME\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS '$DB_USER'@'localhost' IDENTIFIED BY '$DB_PASS';
ALTER USER '$DB_USER'@'localhost' IDENTIFIED BY '$DB_PASS';
GRANT ALL PRIVILEGES ON \`$DB_NAME\`.* TO '$DB_USER'@'localhost';
FLUSH PRIVILEGES;
SQL

# ── Code ───────────────────────────────────────────────────────────────────
step "Fetching the app ($BRANCH)"
if [[ ! -d "$APP_DIR/.git" ]]; then
    mkdir -p "$(dirname "$APP_DIR")"
    git clone --branch "$BRANCH" "$REPO_URL" "$APP_DIR"
fi
chown -R "$APP_USER":www-data "$APP_DIR"
sudo -u "$APP_USER" git -C "$APP_DIR" config core.fileMode false

# ── .env ───────────────────────────────────────────────────────────────────
if [[ ! -f "$ENV_FILE" ]]; then
    step "Writing production .env"
    cp "$APP_DIR/.env.example" "$ENV_FILE"
fi
set_env() {
    local key=$1 value=$2
    if grep -q "^$key=" "$ENV_FILE"; then
        sed -i "s|^$key=.*|$key=$value|" "$ENV_FILE"
    else
        echo "$key=$value" >> "$ENV_FILE"
    fi
}
set_env APP_ENV production
set_env APP_DEBUG false
set_env APP_URL "https://$DOMAIN"
set_env LOG_LEVEL warning
set_env DB_CONNECTION mysql
set_env DB_HOST 127.0.0.1
set_env DB_PORT 3306
set_env DB_DATABASE "$DB_NAME"
set_env DB_USERNAME "$DB_USER"
set_env DB_PASSWORD "$DB_PASS"
set_env SESSION_SECURE_COOKIE true
set_env FILESYSTEM_DISK local
chown "$APP_USER":www-data "$ENV_FILE"
chmod 640 "$ENV_FILE"

# ── Nginx ──────────────────────────────────────────────────────────────────
step "Configuring Nginx for $DOMAIN"
sed -e "s|__DOMAIN__|$DOMAIN|g" -e "s|__APP_DIR__|$APP_DIR|g" \
    "$HERE/nginx.conf" > /etc/nginx/sites-available/bizsuite
ln -sf /etc/nginx/sites-available/bizsuite /etc/nginx/sites-enabled/bizsuite
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl reload nginx

# ── Build, migrate, cache ──────────────────────────────────────────────────
step "Building the app"
cd "$APP_DIR"
grep -q '^APP_KEY=base64:' "$ENV_FILE" || NEED_KEY=1
sudo -u "$APP_USER" composer install --no-dev --optimize-autoloader --no-interaction
[[ -n "${NEED_KEY:-}" ]] && sudo -u "$APP_USER" php artisan key:generate --force
sudo -u "$APP_USER" php artisan storage:link --force
bash "$HERE/deploy.sh" --no-pull

# ── Queue worker, scheduler, backups ───────────────────────────────────────
step "Installing queue worker, scheduler and nightly backup"
sed -e "s|__APP_DIR__|$APP_DIR|g" -e "s|__APP_USER__|$APP_USER|g" \
    "$HERE/bizsuite-queue.service" > /etc/systemd/system/bizsuite-queue.service
systemctl daemon-reload
systemctl enable --now bizsuite-queue
systemctl restart bizsuite-queue

install -d -m 0750 -o root -g root /var/backups/bizsuite
cat > /etc/cron.d/bizsuite <<CRON
# Laravel scheduler
* * * * * $APP_USER cd $APP_DIR && php artisan schedule:run >> /dev/null 2>&1
# Nightly database backup at 02:30, kept for 14 days
30 2 * * * root mysqldump --single-transaction $DB_NAME | gzip > /var/backups/bizsuite/$DB_NAME-\$(date +\%F).sql.gz && find /var/backups/bizsuite -name '*.sql.gz' -mtime +14 -delete
CRON
chmod 644 /etc/cron.d/bizsuite

# ── HTTPS ──────────────────────────────────────────────────────────────────
step "Getting a free HTTPS certificate"
# --keep-until-expiring: on a re-run, reinstall the existing certificate into
# the freshly written Nginx config instead of requesting a new one.
if certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos -m "$EMAIL" --redirect --keep-until-expiring; then
    HTTPS_OK=1
else
    echo "Certificate request failed. Check that ports 80/443 are open in the Oracle"
    echo "security list and that $DOMAIN points to this server, then run:"
    echo "  sudo certbot --nginx -d $DOMAIN -m $EMAIL --agree-tos --redirect"
fi

echo
echo "────────────────────────────────────────────────────────────"
if [[ -n "${HTTPS_OK:-}" ]]; then
    echo " Done. Open https://$DOMAIN and create your account."
else
    echo " Almost done: the app is up at http://$DOMAIN, but HTTPS is not."
    echo " Sign-in needs HTTPS (secure cookies). Fix the certificate step above."
fi
echo " Settings: $ENV_FILE (database password, mail, GSTIN key)"
echo " Update later with: sudo bash $APP_DIR/deploy/oracle/deploy.sh"
echo "────────────────────────────────────────────────────────────"

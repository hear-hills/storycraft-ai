#!/usr/bin/env bash
set -euo pipefail

# Usage:
#   sudo bash bootstrap.sh your.domain.com
# Example:
#   sudo bash bootstrap.sh ai.example.com

DOMAIN=${1:-}
if [[ -z "${DOMAIN}" ]]; then
  echo "[ERROR] Missing domain argument."
  echo "Usage: sudo bash bootstrap.sh your.domain.com"
  exit 1
fi

APP_USER=storycraft
APP_ROOT=/opt/storycraft-ai
APP_LOG=/var/log/storycraft

echo "[1/8] Installing base packages..."
apt-get update
apt-get install -y nginx python3 python3-venv python3-pip git curl rsync ca-certificates gnupg

if ! command -v node >/dev/null 2>&1; then
  echo "[1.1/8] Installing Node.js 20..."
  install -d -m 0755 /etc/apt/keyrings
  curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key | gpg --dearmor -o /etc/apt/keyrings/nodesource.gpg
  echo "deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_20.x nodistro main" > /etc/apt/sources.list.d/nodesource.list
  apt-get update
  apt-get install -y nodejs
fi

if ! id -u "$APP_USER" >/dev/null 2>&1; then
  echo "[2/8] Creating app user: $APP_USER"
  useradd -m -s /bin/bash "$APP_USER"
fi

echo "[3/8] Creating app directories..."
mkdir -p "$APP_ROOT" "$APP_LOG"
chown -R "$APP_USER:$APP_USER" "$APP_ROOT" "$APP_LOG"

echo "[4/8] Syncing project files to $APP_ROOT ..."
# Run this script from project root after uploading repo to server.
# Keep heavy/unnecessary paths out of deployment target.
rsync -a --delete \
  --exclude '.git' \
  --exclude '.venv' \
  --exclude 'node_modules' \
  --exclude 'desktop/release' \
  ./ "$APP_ROOT/"
chown -R "$APP_USER:$APP_USER" "$APP_ROOT"

echo "[5/8] Building frontend..."
su - "$APP_USER" -c "cd $APP_ROOT/frontend && npm install && npm run build"

echo "[6/8] Creating backend venv + installing deps..."
su - "$APP_USER" -c "cd $APP_ROOT/backend && python3 -m venv .venv && . .venv/bin/activate && pip install --upgrade pip && pip install -r app/requirements.txt"

echo "[7/8] Installing service + nginx config..."
cp "$APP_ROOT/deploy/alicloud-lite/storycraft-backend.service" /etc/systemd/system/storycraft-backend.service
cp "$APP_ROOT/deploy/alicloud-lite/nginx-storycraft.conf" /etc/nginx/sites-available/storycraft

# Replace placeholder domain in nginx config
sed -i "s/__DOMAIN__/$DOMAIN/g" /etc/nginx/sites-available/storycraft
sed -i "s/__DOMAIN__/$DOMAIN/g" /etc/systemd/system/storycraft-backend.service

ln -sf /etc/nginx/sites-available/storycraft /etc/nginx/sites-enabled/storycraft
nginx -t
systemctl daemon-reload
systemctl enable storycraft-backend
systemctl restart storycraft-backend
systemctl restart nginx

echo "[8/8] Done. Health checks:"
echo "- Backend: curl http://127.0.0.1:8000/api/health"
echo "- Site:    https://$DOMAIN (or http://$DOMAIN before TLS)"

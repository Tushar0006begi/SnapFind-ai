#!/usr/bin/env bash
set -euo pipefail

# =============================================================================
# SnapFind AI — One-Command Ubuntu VM Setup & Deploy Script (Google Cloud)
# Run on a fresh Ubuntu 22.04/24.04 VM:
#   curl -fsSL https://raw.githubusercontent.com/Tushar0006begi/SnapFind-ai/dev/scripts/deploy-gcp.sh | bash
# =============================================================================

REPO_URL="https://github.com/Tushar0006begi/SnapFind-ai.git"
BRANCH="dev"
APP_DIR="$HOME/SnapFind-ai"

echo "==> [1/4] Installing Docker & Git..."
sudo apt-get update -y
sudo apt-get install -y ca-certificates curl git openssl
if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sudo sh
  sudo usermod -aG docker "$USER" || true
fi

echo "==> [2/4] Cloning/updating SnapFind-ai ($BRANCH)..."
if [ -d "$APP_DIR/.git" ]; then
  cd "$APP_DIR"
  git fetch origin "$BRANCH"
  git checkout "$BRANCH"
  git pull origin "$BRANCH"
else
  git clone -b "$BRANCH" "$REPO_URL" "$APP_DIR"
  cd "$APP_DIR"
fi

echo "==> [3/4] Checking .env configuration..."
if [ ! -f .env ]; then
  cp .env.example .env
  EXTERNAL_IP=$(curl -s -H "Metadata-Flavor: Google" http://metadata.google.internal/computeMetadata/v1/instance/network-interfaces/0/access-configs/0/external-ip 2>/dev/null || curl -s https://ifconfig.me || echo "localhost")
  JWT_GEN=$(openssl rand -base64 48 | tr -d '\n')
  DB_PASS=$(openssl rand -hex 16)

  sed -i "s|SITE_ADDRESS=yourdomain.com|SITE_ADDRESS=:80|g" .env
  sed -i "s|https://yourdomain.com|http://${EXTERNAL_IP}|g" .env
  sed -i "s|APP_CORS_ALLOWED_ORIGINS=.*|APP_CORS_ALLOWED_ORIGINS=*|g" .env
  sed -i "s|AI_CORS_ALLOWED_ORIGINS=.*|AI_CORS_ALLOWED_ORIGINS=*|g" .env
  sed -i "s|change-this-to-a-strong-db-password|${DB_PASS}|g" .env
  sed -i "s|replace-with-a-long-random-secret-at-least-64-chars|${JWT_GEN}|g" .env

  echo "Created .env configured for http://${EXTERNAL_IP} (HTTP). Edit .env later to add your domain + Twilio credentials."
fi

echo "==> [4/4] Starting SnapFind AI with Docker Compose..."
sudo docker compose up -d --build

echo ""
echo "============================================================"
echo "SnapFind AI is starting! Check status with:"
echo "  cd $APP_DIR && sudo docker compose ps"
echo "  sudo docker compose logs -f caddy backend ai-service"
echo "============================================================"

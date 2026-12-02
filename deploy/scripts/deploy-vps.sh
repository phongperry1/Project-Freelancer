#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# TKU Academic Platform — VPS Deployment Script
# Run inside repository root on server: bash deploy/scripts/deploy-vps.sh
# ==============================================================================

APP_DIR="${APP_DIR:-$(pwd)}"
API_PORT="${PORT:-3000}"
cd "$APP_DIR"

echo "[1/6] Pulling latest source code..."
git pull --ff-only

echo "[2/6] Installing dependencies cleanly (including build tools)..."
npm ci --include=dev

echo "[3/6] Generating Prisma Client & applying DB migrations..."
npm run prisma:generate
npm run prisma:deploy

echo "[4/6] Building NestJS API & React Frontend..."
npm run build:api
npm run build:web

echo "[5/6] Reloading PM2 process..."
if pm2 describe tku-api >/dev/null 2>&1; then
  pm2 reload ecosystem.config.cjs --env production --update-env
else
  pm2 start ecosystem.config.cjs --env production
fi
pm2 save

echo "[6/6] Checking API health..."
curl -fsS --retry 5 --retry-delay 2 --retry-connrefused "http://127.0.0.1:${API_PORT}/api/v1/health"
echo ""
echo "Deployment complete!"

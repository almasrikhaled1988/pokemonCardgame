#!/bin/bash

# ─────────────────────────────────────────
#  Configuration
# ─────────────────────────────────────────
PROJECT_ROOT="/home/kh/APPS/pokemonCardgame"
DEPLOY_DIR="/var/www/pokegame"              # nginx root for the Pokémon game
NGINX_SITE="apps"                           # single nginx config that hosts all apps

echo "🎴 Pokémon Card Game — Starting Deployment..."
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

cd "$PROJECT_ROOT" || { echo "❌ Project root not found: $PROJECT_ROOT"; exit 1; }

# ─────────────────────────────────────────
# 1. Type-check
# ─────────────────────────────────────────
echo "🔍 Running type-check..."
npm run type-check

if [ $? -ne 0 ]; then
    echo "❌ Type-check failed. Aborting deployment."
    exit 1
fi

echo "✅ Type-check passed."

# ─────────────────────────────────────────
# 2. Build
# ─────────────────────────────────────────
echo "📦 Building production bundle..."
npm run build-only

if [ $? -ne 0 ]; then
    echo "❌ Build failed. Aborting deployment."
    exit 1
fi

echo "✅ Build succeeded."

# ─────────────────────────────────────────
# 3. Deploy static files
# ─────────────────────────────────────────
echo "🚚 Deploying to $DEPLOY_DIR..."

# Create deploy directory if it doesn't exist
sudo mkdir -p "$DEPLOY_DIR"

# Clear old files and copy fresh build
sudo rm -rf "${DEPLOY_DIR:?}"/*
sudo cp -rv dist/* "$DEPLOY_DIR/"

if [ $? -ne 0 ]; then
    echo "❌ File copy failed. Check permissions for $DEPLOY_DIR."
    exit 1
fi

echo "✅ Static files deployed."

# ─────────────────────────────────────────
# 4. Reload nginx (optional)
# ─────────────────────────────────────────
if [ -n "$NGINX_SITE" ]; then
    echo "🌐 Reloading nginx..."
    if systemctl is-active --quiet nginx 2>/dev/null; then
        sudo systemctl reload nginx
        if [ $? -eq 0 ]; then
            echo "✅ nginx reloaded."
        else
            echo "⚠️  nginx reload failed. Check: sudo systemctl status nginx"
        fi
    else
        echo "ℹ️  nginx is not running — skipping reload."
    fi
fi

# ─────────────────────────────────────────
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "✅ Deployment successful! 🎉"
echo "   Served from: $DEPLOY_DIR"

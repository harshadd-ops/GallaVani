#!/usr/bin/env bash
# Deploy GallaVani on a Linux VM that already runs Docker and nginx.
# Run from the unpacked project folder on the VM:  bash deploy/deploy.sh [domain]
# - builds and starts the container on 127.0.0.1:3130 (never exposed directly),
# - installs the nginx site for the domain (HTTP; add HTTPS with certbot afterwards),
# - waits for /api/health.
set -euo pipefail

DOMAIN="${1:-gallavani.duckdns.org}"
PORT=3130
cd "$(dirname "$0")/.."

# Bind the container to loopback only; nginx is the public entry point.
touch .env
if grep -q '^GALLAVANI_BIND=' .env; then
  sed -i "s|^GALLAVANI_BIND=.*|GALLAVANI_BIND=127.0.0.1:${PORT}|" .env
else
  echo "GALLAVANI_BIND=127.0.0.1:${PORT}" >> .env
fi
chmod 600 .env

sudo docker compose -p gallavani up -d --build
sudo docker image prune -f >/dev/null

SITE=/etc/nginx/sites-available/gallavani
if [ ! -f "$SITE" ]; then
  sed "s/gallavani.duckdns.org/${DOMAIN}/g" deploy/nginx/gallavani.conf | sudo tee "$SITE" >/dev/null
  sudo ln -sf "$SITE" /etc/nginx/sites-enabled/gallavani
  sudo nginx -t
  sudo systemctl reload nginx
fi

for i in $(seq 1 30); do
  if curl -fsS "http://127.0.0.1:${PORT}/api/health" >/dev/null; then
    echo "GallaVani is up on 127.0.0.1:${PORT} (domain: ${DOMAIN})"
    exit 0
  fi
  sleep 2
done
echo "Health check failed" >&2
sudo docker compose -p gallavani logs --tail 50 >&2
exit 1

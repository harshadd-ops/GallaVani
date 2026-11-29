#!/usr/bin/env bash
# Zero-key boot smoke test: docker compose up with NO .env, then check the real app is served.
set -euo pipefail
cd "$(dirname "$0")/.."
# a true zero-key test: ignore any keys exported in the host shell too
unset GEMINI_API_KEY GEMINI_MODEL ANTHROPIC_API_KEY ANTHROPIC_MODEL SARVAM_API_KEY || true
if [ -f .env ]; then echo "NOTE: .env present — moving it aside for a true zero-key test"; mv .env .env.smoke-bak; trap 'mv .env.smoke-bak .env' EXIT; fi

docker compose up -d --build
cleanup() { docker compose down -v >/dev/null 2>&1 || true; }
trap 'cleanup; [ -f .env.smoke-bak ] && mv .env.smoke-bak .env || true' EXIT

for i in $(seq 1 60); do
  if curl -fsS http://localhost:3000/api/health >/dev/null 2>&1; then break; fi
  sleep 2
done
curl -fsS http://localhost:3000/api/health
echo
html=$(curl -fsS http://localhost:3000/)
echo "$html" | grep -q "GallaVani" || { echo "FAIL: main page does not look like GallaVani"; exit 1; }
cfg=$(curl -fsS http://localhost:3000/api/config)
echo "$cfg"
echo "$cfg" | grep -q '"assist":{"status":"not set"' || { echo "FAIL: AI assist should report \"not set\" with zero keys"; exit 1; }
echo "$cfg" | grep -q '"sarvam":"not set"' || { echo "FAIL: Sarvam should report \"not set\" with zero keys"; exit 1; }
curl -fsS http://localhost:3000/eval | grep -q "GallaVani" || { echo "FAIL: /eval not served"; exit 1; }
echo "PASS: zero-key boot serves GallaVani on :3000"

#!/usr/bin/env bash
# WebFinance — Production Deploy Script
set -euo pipefail
cd /root/web-finance

echo '========================================'
echo '  WebFinance — Production Deploy'
echo '========================================'

if [ ! -f .env ]; then
    echo '[FAIL] .env not found!'
    exit 1
fi

echo '[*] Pulling base images...'
docker compose pull

echo '[*] Building services...'
docker compose build \
    --build-arg NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL:-http://localhost:8001/api/v1} \
    --build-arg NEXT_PUBLIC_WS_URL=${NEXT_PUBLIC_WS_URL:-ws://localhost:2080/ws} \
    --build-arg NEXT_PUBLIC_FRONTEND_URL=${NEXT_PUBLIC_FRONTEND_URL:-http://localhost:3000}

echo '[*] Stopping old services...'
docker compose down --remove-orphans

echo '[*] Starting services...'
docker compose up -d

echo '[*] Health checks...'
sleep 10

check_service() {
    local name="$1" url="$2" max_retry="${3:-12}"
    local retry=0
    while [ "$retry" -lt "$max_retry" ]; do
        if curl -sf "$url" >/dev/null 2>&1; then
            echo "  [OK] $name reachable"
            return 0
        fi
        retry=$((retry + 1))
        sleep 5
    done
    echo "  [WARN] $name health check failed after $((max_retry * 5))s"
    return 1
}

check_service 'Backend API' 'http://localhost:301/health'
check_service 'Frontend' 'http://localhost:300/'

docker image prune -f 2>/dev/null || true

echo ''
echo '========================================'
echo '  Deploy Complete!'
echo '========================================'
echo '  Frontend: $FRONTEND_URL'
echo '  API:      $FRONTEND_URL/api/v1'
echo '  Health:   $FRONTEND_URL/health'
echo '========================================'

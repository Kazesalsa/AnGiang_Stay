#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/../.." && pwd)"
ENV_FILE="${SCRIPT_DIR}/.env.prod"
COMPOSE_FILE="${SCRIPT_DIR}/docker-compose.prod.yml"

if docker compose version >/dev/null 2>&1; then
  COMPOSE_CMD=(docker compose)
elif command -v docker-compose >/dev/null 2>&1; then
  COMPOSE_CMD=(docker-compose)
else
  echo "[ERROR] Chưa cài đặt Docker Compose trên máy chủ EC2."
  exit 1
fi

if [[ ! -f "${ENV_FILE}" ]]; then
  echo "[ERROR] Chưa tìm thấy ${ENV_FILE}."
  echo "        Hãy chạy: cp deploy/aws/.env.prod.example deploy/aws/.env.prod && nano deploy/aws/.env.prod"
  exit 1
fi

echo "[1/3] Build & khởi chạy 4 container (PostgreSQL, Backend, Frontend, Nginx)..."
"${COMPOSE_CMD[@]}" --env-file "${ENV_FILE}" -f "${COMPOSE_FILE}" up -d --build

echo "[2/3] Chờ Spring Boot Backend hoàn tất Flyway migration (V1 -> V4)..."
for i in {1..40}; do
  if docker exec thatson-backend curl -fsS http://localhost:8080/actuator/health >/dev/null 2>&1; then
    echo "      Backend đã sẵn sàng (UP)!"
    break
  fi
  sleep 3
done

if [[ "${1:-}" == "--seed" ]]; then
  echo "[3/3] Khởi tạo danh mục thực tế An Giang vào PostgreSQL (thatson-postgres)..."
  (set -a && source "${ENV_FILE}" && set +a && python3 "${ROOT_DIR}/data-seed/seed_data.py" --load-db --container thatson-postgres)
else
  echo "[3/3] Bỏ qua khởi tạo danh mục (thêm cờ --seed ở lần đầu tạo DB mới)."
fi

echo ""
echo "================================================================="
echo "  ThatSon Trails đã deploy thành công!"
"${COMPOSE_CMD[@]}" --env-file "${ENV_FILE}" -f "${COMPOSE_FILE}" ps
echo "================================================================="

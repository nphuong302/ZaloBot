#!/usr/bin/env bash
# ============================================
#  ZaloBot - Khởi động bot cho giờ học (macOS / Linux)
#  Tương đương scripts/start.bat trên Windows.
#  Chạy: ./scripts/start.sh    — Ctrl+C để tắt cả server lẫn ngrok
# ============================================
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

if [ ! -f .env ]; then
  echo "[LỖI] Chưa có file .env — copy .env.example thành .env và điền thông tin trước."
  exit 1
fi

# Đọc 1 biến từ .env. Cắt luôn \r vì .env có thể được soạn trên Windows (CRLF).
# `|| true`: thiếu biến thì trả chuỗi rỗng, KHÔNG để pipefail giết script im lặng.
read_env() {
  grep -E "^$1=" .env 2>/dev/null | tail -1 \
    | sed -e "s/^$1=//" -e 's/\r$//' -e 's/^"//' -e 's/"$//' -e 's/[[:space:]]*$//' || true
}

PORT="$(read_env PORT)"
PORT="${PORT:-3000}"

# Domain ngrok lấy TỪ PUBLIC_BASE_URL — không hardcode riêng, tránh lệch 2 nguồn.
NGROK_DOMAIN="$(read_env PUBLIC_BASE_URL)"
NGROK_DOMAIN="${NGROK_DOMAIN#https://}"
NGROK_DOMAIN="${NGROK_DOMAIN#http://}"
NGROK_DOMAIN="${NGROK_DOMAIN%/}"

case "$NGROK_DOMAIN" in
  ''|your-*|localhost*)
    echo "[LỖI] PUBLIC_BASE_URL trong .env chưa đặt đúng ngrok static domain."
    echo "      Hiện tại: '${NGROK_DOMAIN:-(trống)}' — xem docs/SETUP.md mục 2."
    exit 1
    ;;
esac

command -v node  >/dev/null 2>&1 || { echo "[LỖI] Chưa cài Node.js — https://nodejs.org"; exit 1; }
command -v ngrok >/dev/null 2>&1 || { echo "[LỖI] Chưa cài ngrok — chạy: brew install ngrok"; exit 1; }

SERVER_PID=""
NGROK_PID=""
cleanup() {
  echo ""
  echo "Đang tắt bot..."
  [ -n "$SERVER_PID" ] && kill "$SERVER_PID" 2>/dev/null || true
  [ -n "$NGROK_PID" ]  && kill "$NGROK_PID"  2>/dev/null || true
  wait 2>/dev/null || true
  echo "Đã tắt server + ngrok."
}
trap cleanup EXIT INT TERM

echo "[1/3] Khởi động server..."
node server.js &
SERVER_PID=$!
sleep 3

echo "[2/3] Khởi động ngrok tunnel ($NGROK_DOMAIN)..."
ngrok http "$PORT" --domain="$NGROK_DOMAIN" --log=stdout >/dev/null 2>&1 &
NGROK_PID=$!
sleep 5

echo "[3/3] Mở trang kiểm tra..."
if command -v open >/dev/null 2>&1; then
  open "http://localhost:$PORT/health" 2>/dev/null || true
elif command -v xdg-open >/dev/null 2>&1; then
  xdg-open "http://localhost:$PORT/health" >/dev/null 2>&1 || true
fi

cat <<INFO

============================================
 Nếu trang health hiện {"status":"ok",...}
 => BOT SẴN SÀNG - học sinh có thể nhắn tin

 Public URL: https://$NGROK_DOMAIN
 Nhấn Ctrl+C để TẮT bot (tắt cả server lẫn ngrok).
============================================

INFO

wait

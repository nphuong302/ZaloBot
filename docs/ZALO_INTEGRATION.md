# Kết nối Zalo OA

## Điền credentials vào .env

Từ https://developers.zalo.me → app của bạn:

- `ZALO_APP_ID` — App ID
- `ZALO_APP_SECRET` — App Secret Key
- `ZALO_OA_SECRET_KEY` — OA Secret Key (phần Webhook)
- `ZALO_ACCESS_TOKEN` / `ZALO_REFRESH_TOKEN` — lấy qua công cụ API Explorer hoặc OAuth flow của Zalo.
  Bot tự refresh sau đó (access token chỉ sống ~1 giờ; token mới lưu trong SQLite).

## Đăng ký webhook (1 lần duy nhất)

1. developers.zalo.me → app → **Webhook**
2. URL: `https://<domain-của-bạn>.ngrok-free.dev/webhook`
3. Bật các event: **user_send_text**, **user_send_image**, **follow**

Vì dùng ngrok static domain nên URL không đổi khi tắt/mở lại máy.

## Kiểm tra chữ ký webhook (việc kỹ thuật, làm 1 lần)

Bot hiện chạy chế độ **soft**: nếu chữ ký `X-ZEvent-Signature` không khớp công thức
`sha256(appId + body + timestamp + secretKey)`, bot chỉ ghi log cảnh báo chứ không chặn.

Sau khi nhắn tin thật lần đầu:
1. Xem log cửa sổ server. Nếu KHÔNG có dòng `signature mismatch` → công thức đúng.
2. Thêm `ZALO_SIGNATURE_ENFORCE=1` vào `.env` để bật chặn thật.
3. Nếu CÓ mismatch → gửi dòng log đó cho developer/Claude để chỉnh lại `src/webhook/zaloSignature.js`.

## Rủi ro đã biết: trang cảnh báo của ngrok free

ngrok free đôi khi chèn trang cảnh báo trước request từ browser. Webhook POST từ server Zalo
thường KHÔNG bị chặn, nhưng cần kiểm chứng thực tế lần chạy đầu (xem request tại http://127.0.0.1:4040).
Nếu bị chặn thật: chuyển sang Cloudflare Tunnel + mua domain rẻ (~250k VND/năm) — hỏi Claude để setup.

## Lưu ý giới hạn Zalo

- Bot chỉ **trả lời** được trong vòng 48h kể từ tin nhắn gần nhất của học sinh (tin CS miễn phí).
  Vì vậy quest cá nhân hoá được gửi kèm khi học sinh nhắn "task", không gửi chủ động.
- Nếu máy tắt > 3 tháng, refresh token hết hạn → lấy lại token mới trên developers.zalo.me.

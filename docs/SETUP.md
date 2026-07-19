# Cài đặt một lần (One-time setup)

## 1. Cài đặt phần mềm

- **Node.js 18+**: https://nodejs.org (đã có nếu chạy được `node -v`)
- **ngrok**:
  - Windows: https://ngrok.com/download — giải nén `ngrok.exe` vào thư mục bất kỳ trong PATH
  - macOS: `brew install ngrok`

## 2. Lấy ngrok static domain (miễn phí, vĩnh viễn)

1. Đăng ký tài khoản miễn phí tại https://dashboard.ngrok.com
2. Vào **Setup & Installation** → chạy lệnh `ngrok config add-authtoken <token>` (token hiện trên trang)
3. Vào **Domains** → mỗi tài khoản free được cấp 1 domain tĩnh dạng `abc123.ngrok-free.dev` — ghi lại domain này
4. Mở `.env`, đặt `PUBLIC_BASE_URL=https://<domain-của-bạn>.ngrok-free.dev`

Chỉ cần điền **một chỗ duy nhất** này — script khởi động tự đọc domain từ `.env`,
không phải sửa trong script nữa.

Domain này **không bao giờ đổi**, nên webhook Zalo chỉ cần đăng ký 1 lần duy nhất.

## 3. Cấu hình project

```
cd <thư-mục-ZaloBot>
copy .env.example .env      # macOS: cp .env.example .env
notepad .env                # macOS: mở bằng editor bất kỳ
npm ci
npm run init-db
npm run validate-content
```

`npm ci` cài **đúng** version ghi trong `package-lock.json` — dùng khi dựng môi trường
(máy mới, sau khi clone). Khác `npm install`: `ci` không tự sửa lockfile, nên 2 máy
luôn giống hệt nhau; lệch là nó báo lỗi thay vì âm thầm nâng version.

## 4. Zalo OA — xem `ZALO_INTEGRATION.md`

## 5. Google Sheet gradebook — xem `GOOGLE_SHEETS_SETUP.md`

## 6. LLM API key (triage + quest)

Mặc định dùng **Google Gemini** — free tier ~1500 request/ngày, không cần thẻ tín dụng,
và đọc được ảnh (bắt buộc cho bài nộp bằng ảnh chụp).

1. https://aistudio.google.com/apikey → **Create API key**
2. Điền vào `.env`:

   ```
   LLM_PROVIDER=gemini
   GEMINI_API_KEY=AIza...
   ```

Muốn đổi sang Groq / OpenRouter / Cerebras / Ollama (chạy local) → xem `LLM_PROVIDERS.md`.
Chỉ cần sửa `.env`, không sửa code.

Chưa có key vẫn chạy được: mọi bài tự luận/ảnh sẽ vào `needs_review` để cô chấm tay,
phần trắc nghiệm vẫn chấm tự động bình thường.

## 7. Kiểm tra

```
npm run smoke-test         (phải hiện ALL SMOKE TESTS PASSED)
scripts\start.bat          Windows — mở server + ngrok + trang health
./scripts/start.sh         macOS/Linux (lần đầu: chmod +x scripts/start.sh)
```

## Hàng ngày (trong giờ học)

**Windows**

1. Double-click `scripts\start.bat`
2. Chờ trang health hiện `{"status":"ok"}`
3. Học sinh nhắn tin cho OA bình thường
4. Hết giờ: đóng 2 cửa sổ đen (server + ngrok)

**macOS**

1. Mở Terminal, chạy `./scripts/start.sh`
2. Chờ trang health hiện `{"status":"ok"}`
3. Học sinh nhắn tin cho OA bình thường
4. Hết giờ: nhấn **Ctrl+C** một lần — tắt cả server lẫn ngrok

> ⚠️ **Không bật bot trên 2 máy cùng lúc.** ngrok free chỉ cho 1 phiên trên
> mỗi static domain — máy thứ hai sẽ báo lỗi domain đang được dùng.

## Xem bài chờ duyệt (needs_review)

Mở trình duyệt: `http://localhost:3000/admin/review` — danh sách bài nộp bot chưa chắc chắn, cần cô xem lại. Ảnh bài làm lưu trong `data/uploads/<lớp>/<học sinh>/`.

## Tạo quest cá nhân hoá

Sau buổi học / cuối tuần, chạy trong PowerShell:

```
curl -X POST "http://localhost:3000/admin/generate-quests?classId=<tên-lớp>"
```

Quest sẽ tự gửi cho học sinh vào lần tiếp theo em đó nhắn "task".

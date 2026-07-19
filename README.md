# ZaloBot — IELTS Daily Challenge Bot

Bot Zalo OA cho giáo viên IELTS: gửi bài tập theo ngày/level, chấm trắc nghiệm tự động
trên web dashboard, thu bài tự luận/ảnh qua chat với LLM kiểm tra sơ bộ, ghi kết quả
vào Google Sheet, và tạo quest cá nhân hoá theo điểm yếu từng học sinh.

## Kiến trúc

```
Học sinh (Zalo) ──> Zalo OA ──webhook──> ngrok static domain ──> Express (máy giáo viên :3000)
Học sinh (browser) ──> link dashboard ──────────────────────────────┤
                                                                    ├─ SQLite  (nguồn dữ liệu chính)
                                                                    ├─ Google Sheets (sổ điểm cho cô)
                                                                    └─ LLM API (triage + quests)
```

- **Trắc nghiệm/điền từ**: chấm deterministic theo answer key — chính xác 100%, không dùng LLM.
- **Tự luận/ảnh**: LLM chỉ *sàng lọc* (hoàn thành/chưa + confidence). Không chắc chắn → `needs_review` cho cô.
- **Provider LLM cắm rút được**: Gemini (mặc định, free ~1500 req/ngày) / Groq / OpenRouter / Cerebras / Ollama — đổi bằng 1 dòng `.env`.
- Máy chỉ cần bật trong khung giờ học; ngrok static domain nên webhook đăng ký 1 lần duy nhất.

## Bắt đầu

1. `docs/SETUP.md` — cài đặt một lần (Node, ngrok, .env)
2. `docs/ZALO_INTEGRATION.md` — kết nối Zalo OA + webhook
3. `docs/GOOGLE_SHEETS_SETUP.md` — sổ điểm Google Sheet
4. `docs/LLM_PROVIDERS.md` — chọn/đổi provider LLM, free tier, biến `.env`
5. `docs/WEEKLY_CONTENT_WORKFLOW.md` — quy trình soạn bài hàng tuần (Doc → JSON)

```
npm ci                    # cài đúng version trong package-lock.json
npm run init-db
npm run validate-content
npm run smoke-test        # test toàn bộ pipeline, không cần Zalo/LLM/Sheets
scripts\start.bat         # chạy thật (Windows) — macOS/Linux: ./scripts/start.sh
```

> `npm ci` để dựng lại môi trường (máy mới, sau khi clone) — cài y hệt lockfile, không sửa gì.
> Chỉ dùng `npm install <package>` khi **thêm package mới**; nó cập nhật `package-lock.json`,
> nhớ commit file lock đó theo.

## Demo tĩnh (không cần server)

Mở bằng double-click, xem trước giao diện:

- `demo/dashboard-student.html` — giao diện học sinh làm bài
- `demo/dashboard-teacher.html` — giao diện cô xem sổ điểm + duyệt bài

## Lệnh học sinh dùng trong Zalo

| Nhắn | Bot làm gì |
|---|---|
| (follow OA lần đầu) | Hỏi tên → lớp → level |
| `task` | Gửi bài tập hôm nay + link dashboard + quest đang chờ |
| `level` | Đổi level 5.0 ↔ 6.5 |
| `<Họ tên> hoàn thành phần <tên phần>: <nội dung>` | Nộp bài tự luận |
| (gửi ảnh sau khi nộp) | Ảnh tự gắn vào phần vừa nộp |

## Cho developer

- Smoke test: `npm run smoke-test` (DRY_RUN, DB riêng, không gọi API ngoài)
- Mọi lời gọi LLM đi qua `src/llm/index.js`; danh sách provider trong `src/llm/providers.js`
- Bài chờ duyệt: `GET /admin/review`
- Tạo quest: `POST /admin/generate-quests?classId=<lớp>` hoặc `?studentId=<id>`
- Cú pháp nộp bài nằm trong `.env` (`SUBMISSION_PATTERN`) — chỉnh khi có tin nhắn mẫu thật
- Chữ ký webhook chạy soft mode đến khi xác nhận công thức (`ZALO_SIGNATURE_ENFORCE=1`)

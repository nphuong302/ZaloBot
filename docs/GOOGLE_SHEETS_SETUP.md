# Kết nối Google Sheet gradebook

Bot ghi mỗi bài nộp thành 1 dòng vào Sheet để cô theo dõi. SQLite trong `data/` mới là
nguồn dữ liệu chính — Sheet lỗi thì bot vẫn chạy bình thường, dữ liệu không mất.

## Các bước (làm 1 lần, ~10 phút)

1. Vào https://console.cloud.google.com → **New Project** (tên tuỳ ý, ví dụ `zalobot-gradebook`)
2. **APIs & Services → Library** → tìm **Google Sheets API** → **Enable**
3. **IAM & Admin → Service Accounts** → **Create Service Account** (tên tuỳ ý, không cần cấp role gì)
4. Bấm vào service account vừa tạo → tab **Keys** → **Add Key → JSON** → tải file về,
   lưu thành `config/service-account.json` trong thư mục ZaloBot
5. Tạo 1 Google Sheet mới tên tuỳ ý, tab đầu đổi tên thành **Gradebook**, dòng 1 điền header:

   | A | B | C | D | E | F | G | H | I | J |
   |---|---|---|---|---|---|---|---|---|---|
   | Ngày | Học sinh | Lớp | Level | Task | Loại | Trạng thái | Điểm/Ghi chú | Confidence | Thời gian |

6. Bấm **Share** trên Sheet → dán email của service account
   (dạng `ten@project-id.iam.gserviceaccount.com`, xem trong file JSON, trường `client_email`) → quyền **Editor**
7. Copy ID của Sheet từ URL (`https://docs.google.com/spreadsheets/d/<ID-này>/edit`)
   → điền vào `.env`: `GRADEBOOK_SPREADSHEET_ID=<ID>`

## Ý nghĩa cột Trạng thái

- `graded` — đã chấm xong (trắc nghiệm: điểm chính xác 100%; tự luận: LLM tin tưởng >= 75% là đã hoàn thành)
- `needs_review` — **cô cần xem lại** (LLM không chắc chắn, chưa cấu hình API key, hoặc lỗi hệ thống)
- `assigned` — quest cá nhân hoá vừa được giao

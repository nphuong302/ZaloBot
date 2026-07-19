# Quy trình soạn bài hàng tuần (Doc → JSON)

Mỗi tuần cô có 1 Google Doc "Weekly Challenge". Bot không đọc Doc trực tiếp —
cô chuyển Doc thành file JSON bằng Claude (5-10 phút/tuần), bot đọc file JSON.

## Các bước

1. Mở Claude (claude.ai hoặc Claude Code)
2. Copy toàn bộ prompt trong `scripts/convert-doc-to-json.md`, dán vào Claude
3. Dán tiếp nội dung Google Doc tuần này (hoặc share link nếu dùng Claude có kết nối Drive)
4. Claude trả về các file JSON — mỗi ngày × mỗi level 1 file
5. Lưu file vào `content/<tên-lớp>/` với đúng tên `YYYY-MM-DD_<level>.json`
   (ví dụ `content/ielts-a/2026-07-06_5.0.json`)
6. Chạy kiểm tra: `npm run validate-content` — tất cả phải hiện ✅
7. Xong — đến giờ học chỉ cần chạy `scripts\start.bat` (Windows) hoặc `./scripts/start.sh` (macOS)

## Nhiều lớp

Mỗi lớp 1 thư mục con trong `content/`. Tên thư mục = tên lớp học sinh chọn khi đăng ký.
Lớp khác nhau có thể dùng dạng bài hoàn toàn khác nhau — chỉ cần đúng schema JSON.

## Lưu ý khi soạn

- Câu hỏi **trắc nghiệm / điền từ** (`mcq`, `fill_blank`) → học sinh làm trên dashboard, chấm tự động
- Bài **tự luận / chụp ảnh** (`open_text`, `photo_submit`) → PHẢI viết `rubric` rõ ràng
  (bot đưa rubric cho LLM để kiểm tra học sinh làm thật hay chưa)
- Gắn `error_category` cho từng câu để bot phân tích điểm yếu và tạo quest:
  `cant_locate_information` | `distractor_choice` | `vocabulary_gap` | `spelling_grammar`

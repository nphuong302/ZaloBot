# Prompt chuyển Weekly Challenge Doc → JSON cho ZaloBot

Copy toàn bộ phần dưới đây dán vào Claude, sau đó dán nội dung Google Doc tuần này.

---

Bạn là công cụ chuyển giáo án IELTS thành file JSON cho bot bài tập. Tôi sẽ dán nội dung
Google Doc "Weekly Challenge" (7 ngày, mỗi ngày có track Level 5.0 Core và Level 6.5 Extension).

Hãy chuyển thành các file JSON, **mỗi ngày × mỗi level = 1 file**, tên file `YYYY-MM-DD_<level>.json`.

Schema bắt buộc:

```json
{
  "class_id": "<TÊN_LỚP — tôi sẽ cho biết>",
  "date": "YYYY-MM-DD",
  "day_of_week": "Mon",
  "level": "5.0",
  "level_label": "Core",
  "tasks": [
    {
      "id": "<thứ>-<level>-<skill>-<số>", "type": "mcq", "section": "Listening",
      "title": "...", "question": "...",
      "options": ["...", "...", "...", "..."],
      "answer_key": "B", "points": 1,
      "error_category": "distractor_choice"
    },
    {
      "id": "...", "type": "fill_blank", "section": "Vocabulary",
      "prompt": "Câu có chỗ trống ______.",
      "answer_key": ["đáp án", "đáp án khác được chấp nhận"], "points": 1,
      "error_category": "vocabulary_gap"
    },
    {
      "id": "...", "type": "open_text", "section": "Writing",
      "title": "...", "instructions": "Hướng dẫn tiếng Việt cho học sinh",
      "rubric": "Completion rubric IN ENGLISH: what a complete submission must contain",
      "points": 1
    },
    {
      "id": "...", "type": "photo_submit", "section": "Error Log",
      "instructions": "Hướng dẫn chụp ảnh",
      "rubric": "Rubric in English describing what the photo must show",
      "points": 1
    }
  ],
  "recurring": { "score_field_label": "Record your score: __/__", "error_log_required": true }
}
```

Quy tắc:
1. Bài nghe/đọc có đáp án cụ thể → tạo `mcq` hoặc `fill_blank` (bot chấm tự động).
   Nếu Doc không có sẵn câu hỏi trắc nghiệm, hãy TỰ TẠO 3-5 câu mcq kiểm tra việc học sinh
   đã thật sự nghe/đọc bài (hỏi chi tiết trong bài, phân tích distractor...).
2. Bài viết, nói, ghi chép, sổ lỗi sai → `open_text` hoặc `photo_submit`, rubric phải đo được
   (số từ tối thiểu, số mục tối thiểu, phải nhắc đến gì...).
3. `error_category` chỉ dùng 4 giá trị: `cant_locate_information`, `distractor_choice`,
   `vocabulary_gap`, `spelling_grammar`.
4. `answer_key` của mcq là chữ cái (A/B/C/D) theo thứ tự options.
5. Giữ nguyên tiếng Việt trong hướng dẫn cho học sinh; rubric viết tiếng Anh.
6. Nếu nội dung nào không rõ (thiếu đáp án, không rõ level nào), HỎI tôi trước khi tự đoán.

Tên lớp (class_id): [ĐIỀN TÊN LỚP]
Ngày thứ Hai của tuần: [ĐIỀN NGÀY YYYY-MM-DD]

Nội dung Doc:
[DÁN NỘI DUNG DOC VÀO ĐÂY]

/** All Vietnamese bot message templates in one place, so the teacher can tune wording without touching logic. */
const { listClasses } = require('../../content/contentLoader');

const WELCOME =
  `👋 Chào em! Đây là bot Daily Challenge IELTS.\n\n` +
  `Để bắt đầu, em cho cô biết HỌ VÀ TÊN đầy đủ của em nhé (ví dụ: Nguyễn Văn An).`;

function askClass() {
  const classes = listClasses();
  const lines = classes.map((c, i) => `${i + 1}. ${c}`);
  return `Em học lớp nào? Trả lời bằng số:\n${lines.join('\n')}`;
}

const ASK_LEVEL = `Em chọn level nào? Trả lời bằng số:\n1. Level 5.0 (Core)\n2. Level 6.5 (Extension)`;

function registered(name, classId, level) {
  return (
    `✅ Đăng ký xong!\n• Tên: ${name}\n• Lớp: ${classId}\n• Level: ${level}\n\n` +
    `Nhắn "task" bất cứ lúc nào để nhận bài tập hôm nay.\n` +
    `Nhắn "level" để đổi level.`
  );
}

const NO_CONTENT_TODAY = (date) =>
  `📭 Chưa có bài tập cho hôm nay (${date}). Em quay lại sau nhé, hoặc hỏi cô giáo.`;

const HELP =
  `🤖 Các lệnh:\n` +
  `• "task" — nhận bài tập hôm nay\n` +
  `• "level" — đổi level (5.0 / 6.5)\n` +
  `• Nộp bài tự luận: nhắn "Họ tên hoàn thành phần <tên phần>"\n` +
  `• Nộp ảnh: gửi ảnh bài làm ngay sau tin nhắn nộp bài`;

function taskMenu(numbered) {
  const lines = numbered.map(({ num, task }) => `${num}. ${task.section} — ${task.title || task.instructions || task.id}`);
  return `Em đang nộp cho phần nào? Trả lời bằng SỐ:\n${lines.join('\n')}`;
}

function submissionReceived(name, taskLabel) {
  return `📥 Đã nhận bài của ${name} cho phần "${taskLabel}". Bot đang kiểm tra…`;
}

function triageResult(taskLabel, result) {
  if (result.status === 'graded') {
    return `✅ ${taskLabel}: Đã ghi nhận hoàn thành. ${result.note || ''}`;
  }
  return `📋 ${taskLabel}: Đã ghi nhận, cô giáo sẽ xem lại. ${result.note || ''}`;
}

const PHOTO_NO_CONTEXT =
  `📷 Cô nhận được ảnh rồi, nhưng chưa biết ảnh này cho phần nào.\n` +
  `Em nhắn "Họ tên hoàn thành phần <tên phần>" trước rồi gửi lại ảnh nhé.`;

module.exports = {
  WELCOME,
  askClass,
  ASK_LEVEL,
  registered,
  NO_CONTENT_TODAY,
  HELP,
  taskMenu,
  submissionReceived,
  triageResult,
  PHOTO_NO_CONTEXT,
};

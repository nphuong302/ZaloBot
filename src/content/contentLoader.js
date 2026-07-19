const fs = require('fs');
const path = require('path');
const config = require('../../config/config');
const { validateDayContent } = require('./schema');

/** Returns today's date as YYYY-MM-DD in local time. */
function todayStr() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function contentFilePath(classId, date, level) {
  return path.join(config.paths.contentDir, classId, `${date}_${level}.json`);
}

/**
 * Loads day content for a class/date/level. Returns null if the file doesn't exist.
 * Throws if the file exists but fails schema validation (bad content should be loud, not silent).
 */
function loadDayContent(classId, date, level) {
  const file = contentFilePath(classId, date, level);
  if (!fs.existsSync(file)) return null;
  const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
  const errors = validateDayContent(doc, path.basename(file));
  if (errors.length > 0) throw new Error(`Invalid content file:\n${errors.join('\n')}`);
  return doc;
}

function listClasses() {
  if (!fs.existsSync(config.paths.contentDir)) return [];
  return fs
    .readdirSync(config.paths.contentDir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name);
}

/** Groups tasks by section preserving first-seen order. */
function groupBySection(tasks) {
  const sections = new Map();
  for (const task of tasks) {
    if (!sections.has(task.section)) sections.set(task.section, []);
    sections.get(task.section).push(task);
  }
  return sections;
}

const TYPE_LABELS = {
  mcq: 'Trắc nghiệm (làm trên dashboard)',
  fill_blank: 'Điền từ (làm trên dashboard)',
  open_text: 'Tự luận (nhắn tin nộp bài)',
  photo_submit: 'Chụp ảnh nộp bài',
};

/**
 * Renders the Zalo text summary for a day's tasks.
 * Numbered task list is the same numbering used by the numbered-menu fallback,
 * so "task 3" in a student reply always resolves unambiguously.
 */
function renderZaloSummary(doc, dashboardUrl) {
  const lines = [];
  lines.push(`📚 Daily Challenge ${doc.date} — Level ${doc.level}${doc.level_label ? ` (${doc.level_label})` : ''}`);
  lines.push('');

  const hasDashboardTasks = doc.tasks.some((t) => t.type === 'mcq' || t.type === 'fill_blank');
  let num = 0;
  for (const [section, tasks] of groupBySection(doc.tasks)) {
    lines.push(`── ${section} ──`);
    for (const task of tasks) {
      num += 1;
      const title = task.title || task.question || task.prompt || task.instructions || '';
      lines.push(`${num}. [${TYPE_LABELS[task.type] || task.type}] ${truncate(title, 120)}`);
      if (task.type === 'open_text' || task.type === 'photo_submit') {
        lines.push(`   👉 ${task.instructions}`);
      }
    }
    lines.push('');
  }

  if (hasDashboardTasks && dashboardUrl) {
    lines.push(`✏️ Làm phần trắc nghiệm/điền từ tại đây (chấm điểm ngay):`);
    lines.push(dashboardUrl);
    lines.push('');
  }
  lines.push('📝 Nộp bài tự luận: nhắn "Họ tên hoàn thành phần <tên phần>" hoặc gửi ảnh bài làm.');
  lines.push('Ghi điểm của bạn vào sổ: Record your score: __/__');
  return lines.join('\n');
}

/** Ordered task list used for numbered-menu disambiguation. */
function numberedTasks(doc) {
  const result = [];
  let num = 0;
  for (const [, tasks] of groupBySection(doc.tasks)) {
    for (const task of tasks) {
      num += 1;
      result.push({ num, task });
    }
  }
  return result;
}

function truncate(s, n) {
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}

module.exports = {
  todayStr,
  contentFilePath,
  loadDayContent,
  listClasses,
  groupBySection,
  renderZaloSummary,
  numberedTasks,
};

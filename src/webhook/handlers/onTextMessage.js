/**
 * Text message handler: onboarding state machine, "task" command,
 * "hoàn thành phần..." submissions, numbered-menu disambiguation.
 */
const config = require('../../../config/config');
const studentsRepo = require('../../db/repositories/studentsRepo');
const submissionsRepo = require('../../db/repositories/submissionsRepo');
const { getDb } = require('../../db/db');
const { sendText } = require('../../zalo/zaloClient');
const { loadDayContent, todayStr, renderZaloSummary, numberedTasks, listClasses } = require('../../content/contentLoader');
const { parseSubmissionText, resolveTask } = require('../../grading/submissionParser');
const { triageSubmission } = require('../../grading/llmTriage');
const { appendResultRow } = require('../../sheets/gradebookWriter');
const { issueToken } = require('../../dashboard/tokens');
const msg = require('./messages');

module.exports = async function onTextMessage(event) {
  const zaloUserId = event.sender?.id;
  const text = (event.message?.text || '').trim();
  if (!zaloUserId || !text) return;

  let student = studentsRepo.findByZaloId(zaloUserId);
  if (!student) {
    student = studentsRepo.create(zaloUserId);
    await sendText(zaloUserId, msg.WELCOME);
    return;
  }

  if (student.onboarding_state !== 'ready') {
    await handleOnboarding(student, text);
    return;
  }

  const lower = text.toLowerCase();
  if (lower === 'task' || lower === 'bài tập' || lower === 'bai tap') {
    await sendDailyTasks(student);
    return;
  }
  if (lower === 'level') {
    studentsRepo.update(student.id, { onboarding_state: 'awaiting_level' });
    await sendText(zaloUserId, msg.ASK_LEVEL);
    return;
  }
  if (lower === 'help' || lower === 'menu') {
    await sendText(zaloUserId, msg.HELP);
    return;
  }

  // Numbered reply resolving a pending "which task?" menu
  if (/^\d{1,2}$/.test(text)) {
    const handled = await handleMenuReply(student, parseInt(text, 10));
    if (handled) return;
  }

  // "Họ tên hoàn thành phần ..." submission
  const parsed = parseSubmissionText(text);
  if (parsed) {
    await handleTextSubmission(student, parsed, text);
    return;
  }

  await sendText(zaloUserId, msg.HELP);
};

async function handleOnboarding(student, text) {
  const zaloUserId = student.zalo_user_id;

  if (student.onboarding_state === 'new' || student.onboarding_state === 'awaiting_name') {
    if (text.length < 3 || /^\d+$/.test(text)) {
      await sendText(zaloUserId, msg.WELCOME);
      return;
    }
    studentsRepo.update(student.id, { full_name: text, onboarding_state: 'awaiting_class' });
    await sendText(zaloUserId, msg.askClass());
    return;
  }

  if (student.onboarding_state === 'awaiting_class') {
    const classes = listClasses();
    const idx = parseInt(text, 10) - 1;
    const classId = classes[idx] || (classes.includes(text) ? text : null);
    if (!classId) {
      await sendText(zaloUserId, msg.askClass());
      return;
    }
    studentsRepo.update(student.id, { class_id: classId, onboarding_state: 'awaiting_level' });
    await sendText(zaloUserId, msg.ASK_LEVEL);
    return;
  }

  if (student.onboarding_state === 'awaiting_level') {
    const level = text === '1' ? '5.0' : text === '2' ? '6.5' : config.levels.includes(text) ? text : null;
    if (!level) {
      await sendText(zaloUserId, msg.ASK_LEVEL);
      return;
    }
    const updated = studentsRepo.update(student.id, { level, onboarding_state: 'ready' });
    await sendText(zaloUserId, msg.registered(updated.full_name, updated.class_id, updated.level));
    await sendDailyTasks(updated);
  }
}

async function sendDailyTasks(student) {
  const date = todayStr();
  let doc;
  try {
    doc = loadDayContent(student.class_id, date, student.level);
  } catch (e) {
    await sendText(student.zalo_user_id, `⚠️ File bài tập hôm nay bị lỗi, báo cô giáo giúp em nhé. (${e.message})`);
    return;
  }
  if (!doc) {
    await sendText(student.zalo_user_id, msg.NO_CONTENT_TODAY(date));
    return;
  }

  const hasQuiz = doc.tasks.some((t) => t.type === 'mcq' || t.type === 'fill_blank');
  const dashboardUrl = hasQuiz
    ? `${config.publicBaseUrl}/dashboard/?token=${issueToken(student.id)}`
    : null;
  await sendText(student.zalo_user_id, renderZaloSummary(doc, dashboardUrl));

  // Deliver any pending personalised quests alongside the daily tasks.
  const questsRepo = require('../../db/repositories/questsRepo');
  const pendingQuests = questsRepo.listByStudent(student.id, 'assigned');
  for (const quest of pendingQuests) {
    await sendText(
      student.zalo_user_id,
      `🎯 QUEST RIÊNG CHO EM (dựa trên lỗi sai gần đây):\n\n${quest.task.title}\n${quest.task.instructions}\n\n` +
        `Nộp bằng cách nhắn "Họ tên hoàn thành phần quest" hoặc gửi ảnh.`
    );
  }
}

/** Handles a bare-number reply if a disambiguation menu is pending. Returns true if consumed. */
async function handleMenuReply(student, num) {
  const pending = getDb().prepare('SELECT * FROM pending_submission WHERE student_id = ?').get(student.id);
  if (!pending || pending.task_id !== '__menu__') return false;
  if (new Date(pending.expires_at) < new Date()) {
    getDb().prepare('DELETE FROM pending_submission WHERE student_id = ?').run(student.id);
    return false;
  }

  const doc = loadDayContent(pending.class_id, pending.date, pending.level);
  if (!doc) return false;
  const entry = numberedTasks(doc).find((e) => e.num === num);
  if (!entry) {
    await sendText(student.zalo_user_id, msg.taskMenu(numberedTasks(doc).filter(({ task }) => task.type === 'open_text' || task.type === 'photo_submit')));
    return true;
  }

  getDb().prepare('DELETE FROM pending_submission WHERE student_id = ?').run(student.id);
  await recordSubmission(student, entry.task, doc, { text: `(chọn từ menu: ${num})` });
  return true;
}

async function handleTextSubmission(student, parsed, rawText) {
  const date = todayStr();
  const doc = loadDayContent(student.class_id, date, student.level);
  if (!doc) {
    await sendText(student.zalo_user_id, msg.NO_CONTENT_TODAY(date));
    return;
  }

  // Quest submissions: "... hoàn thành phần quest"
  if (/quest/i.test(parsed.part)) {
    const questsRepo = require('../../db/repositories/questsRepo');
    const pending = questsRepo.listByStudent(student.id, 'assigned');
    if (pending.length > 0) {
      const quest = pending[0];
      await recordSubmission(student, { ...quest.task, id: quest.quest_task_id, type: 'open_text' }, doc, { text: parsed.note || rawText }, true);
      return;
    }
  }

  const { match, candidates } = resolveTask(parsed.part, doc.tasks);
  if (!match) {
    // Remember we're waiting for a menu pick; the number reply resolves it.
    upsertPendingMenu(student, date);
    const submittable = numberedTasks(doc).filter(({ task }) => task.type === 'open_text' || task.type === 'photo_submit');
    await sendText(student.zalo_user_id, msg.taskMenu(candidates.length ? numberedTasks(doc).filter((e) => candidates.includes(e.task)) : submittable));
    return;
  }

  await recordSubmission(student, match, doc, { text: parsed.note || rawText });
}

function upsertPendingMenu(student, date) {
  getDb()
    .prepare(
      `INSERT INTO pending_submission (student_id, task_id, class_id, date, level, expires_at)
       VALUES (@sid, '__menu__', @cid, @date, @level, @exp)
       ON CONFLICT(student_id) DO UPDATE SET task_id='__menu__', class_id=@cid, date=@date, level=@level, expires_at=@exp`
    )
    .run({
      sid: student.id,
      cid: student.class_id,
      date,
      level: student.level,
      exp: new Date(Date.now() + config.submission.photoLinkWindowMinutes * 60000).toISOString(),
    });
}

/** Records a text submission, runs triage, replies, mirrors to the Sheet, opens the photo-link window. */
async function recordSubmission(student, task, doc, submission, isQuest = false) {
  const date = todayStr();
  const taskLabel = task.section ? `${task.section} — ${task.title || ''}`.trim().replace(/—\s*$/, '') : task.id;

  await sendText(student.zalo_user_id, msg.submissionReceived(student.full_name, taskLabel));

  const row = submissionsRepo.insert({
    student_id: student.id,
    class_id: student.class_id,
    date,
    level: student.level,
    task_id: task.id,
    task_type: isQuest ? 'quest' : task.task_type || task.type,
    submission_type: 'text',
    raw_content: submission.text || null,
    error_category: task.error_category || null,
  });

  const result = await triageSubmission(task, submission);
  submissionsRepo.updateGrading(row.id, {
    status: result.status,
    note: result.note,
    confidence: result.confidence,
    graded_at: new Date().toISOString(),
  });

  if (isQuest) {
    const questsRepo = require('../../db/repositories/questsRepo');
    questsRepo.updateStatus(task.id, result.status);
  }

  appendResultRow({
    date,
    studentName: student.full_name,
    classId: student.class_id,
    level: student.level,
    taskId: task.id,
    taskType: isQuest ? 'quest' : task.type,
    status: result.status,
    scoreOrNote: result.note,
    confidence: result.confidence,
  });

  await sendText(student.zalo_user_id, msg.triageResult(taskLabel, result));

  // Open the photo-link window: a photo arriving soon attaches to this same task.
  getDb()
    .prepare(
      `INSERT INTO pending_submission (student_id, task_id, class_id, date, level, expires_at)
       VALUES (@sid, @tid, @cid, @date, @level, @exp)
       ON CONFLICT(student_id) DO UPDATE SET task_id=@tid, class_id=@cid, date=@date, level=@level, expires_at=@exp`
    )
    .run({
      sid: student.id,
      tid: task.id,
      cid: student.class_id,
      date,
      level: student.level,
      exp: new Date(Date.now() + config.submission.photoLinkWindowMinutes * 60000).toISOString(),
    });
}

module.exports.recordSubmission = recordSubmission;

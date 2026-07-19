/**
 * Image handler: links the photo to a task via the pending-submission window
 * (or the day's single photo_submit task), downloads it, and runs triage.
 */
const config = require('../../../config/config');
const studentsRepo = require('../../db/repositories/studentsRepo');
const submissionsRepo = require('../../db/repositories/submissionsRepo');
const { getDb } = require('../../db/db');
const { sendText } = require('../../zalo/zaloClient');
const { downloadImage } = require('../../zalo/mediaDownloader');
const { loadDayContent, todayStr } = require('../../content/contentLoader');
const { triageSubmission } = require('../../grading/llmTriage');
const { appendResultRow } = require('../../sheets/gradebookWriter');
const msg = require('./messages');

module.exports = async function onImageMessage(event) {
  const zaloUserId = event.sender?.id;
  const imageUrl = event.message?.attachments?.[0]?.payload?.url;
  if (!zaloUserId || !imageUrl) return;

  const student = studentsRepo.findByZaloId(zaloUserId);
  if (!student || student.onboarding_state !== 'ready') {
    await sendText(zaloUserId, msg.WELCOME);
    return;
  }

  const date = todayStr();
  const doc = loadDayContent(student.class_id, date, student.level);
  if (!doc) {
    await sendText(zaloUserId, msg.NO_CONTENT_TODAY(date));
    return;
  }

  const task = resolvePhotoTask(student, doc);
  if (!task) {
    await sendText(zaloUserId, msg.PHOTO_NO_CONTEXT);
    return;
  }

  const taskLabel = task.section ? `${task.section} — ${task.title || ''}`.trim().replace(/—\s*$/, '') : task.id;
  await sendText(zaloUserId, msg.submissionReceived(student.full_name, taskLabel));

  let photoPath = null;
  try {
    photoPath = await downloadImage(imageUrl, student.class_id, zaloUserId);
  } catch (e) {
    console.error(`[image] download failed: ${e.message}`);
  }

  const row = submissionsRepo.insert({
    student_id: student.id,
    class_id: student.class_id,
    date,
    level: student.level,
    task_id: task.id,
    task_type: task.type,
    submission_type: 'photo',
    photo_path: photoPath,
    error_category: task.error_category || null,
  });

  const result = photoPath
    ? await triageSubmission(task, { imagePath: photoPath })
    : { completed: null, confidence: 0, note: 'Không tải được ảnh — chờ giáo viên duyệt.', status: 'needs_review' };

  submissionsRepo.updateGrading(row.id, {
    status: result.status,
    note: result.note,
    confidence: result.confidence,
    graded_at: new Date().toISOString(),
  });

  appendResultRow({
    date,
    studentName: student.full_name,
    classId: student.class_id,
    level: student.level,
    taskId: task.id,
    taskType: task.type,
    status: result.status,
    scoreOrNote: result.note,
    confidence: result.confidence,
  });

  await sendText(zaloUserId, msg.triageResult(taskLabel, result));

  getDb().prepare('DELETE FROM pending_submission WHERE student_id = ?').run(student.id);
};

/** Priority: valid pending window > single photo_submit task today > null (ask). */
function resolvePhotoTask(student, doc) {
  const pending = getDb().prepare('SELECT * FROM pending_submission WHERE student_id = ?').get(student.id);
  if (pending && pending.task_id !== '__menu__' && new Date(pending.expires_at) >= new Date()) {
    const task = doc.tasks.find((t) => t.id === pending.task_id);
    if (task) return task;
  }
  const photoTasks = doc.tasks.filter((t) => t.type === 'photo_submit');
  if (photoTasks.length === 1) return photoTasks[0];
  return null;
}

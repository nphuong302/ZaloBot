/**
 * Dashboard API: serves quiz content (answer keys stripped) and grades submissions.
 * Student identity comes from the HMAC token the bot put in the dashboard link.
 */
const express = require('express');
const { verifyToken } = require('./tokens');
const { loadDayContent, todayStr } = require('../content/contentLoader');
const { gradeTask } = require('../grading/deterministicGrader');
const studentsRepo = require('../db/repositories/studentsRepo');
const submissionsRepo = require('../db/repositories/submissionsRepo');
const { appendResultRow } = require('../sheets/gradebookWriter');

const router = express.Router();

function authStudent(req, res) {
  const studentId = verifyToken(req.query.token || req.body?.token);
  if (!studentId) {
    res.status(401).json({ error: 'Link hết hạn hoặc không hợp lệ. Nhắn "task" cho bot để lấy link mới.' });
    return null;
  }
  const student = studentsRepo.findById(studentId);
  if (!student || !student.class_id || !student.level) {
    res.status(401).json({ error: 'Chưa đăng ký. Nhắn tin cho bot để đăng ký trước.' });
    return null;
  }
  return student;
}

/** Quiz payload for the student's class/level today. Answer keys are stripped server-side. */
router.get('/api/quiz', (req, res) => {
  const student = authStudent(req, res);
  if (!student) return;

  const date = todayStr();
  let doc;
  try {
    doc = loadDayContent(student.class_id, date, student.level);
  } catch (e) {
    return res.status(500).json({ error: `Lỗi file bài tập: ${e.message}` });
  }
  if (!doc) return res.status(404).json({ error: `Chưa có bài tập cho hôm nay (${date}).` });

  const quizTasks = doc.tasks
    .filter((t) => t.type === 'mcq' || t.type === 'fill_blank')
    .map((t) => ({
      id: t.id,
      type: t.type,
      section: t.section,
      title: t.title || '',
      question: t.question || t.prompt || '',
      options: t.type === 'mcq' ? t.options : undefined,
      points: t.points ?? 1,
      alreadySubmitted: submissionsRepo.hasSubmission(student.id, t.id, date),
    }));

  res.json({
    studentName: student.full_name,
    classId: student.class_id,
    date,
    level: student.level,
    tasks: quizTasks,
  });
});

/**
 * Body: { token, answers: { <taskId>: "B" | "free text" } }
 * Grades deterministically, stores rows, mirrors to the Sheet, returns per-task results.
 */
router.post('/api/submit', express.json(), async (req, res) => {
  const student = authStudent(req, res);
  if (!student) return;

  const answers = req.body?.answers;
  if (!answers || typeof answers !== 'object' || Object.keys(answers).length === 0) {
    return res.status(400).json({ error: 'Chưa có câu trả lời nào.' });
  }

  const date = todayStr();
  let doc;
  try {
    doc = loadDayContent(student.class_id, date, student.level);
  } catch (e) {
    return res.status(500).json({ error: `Lỗi file bài tập: ${e.message}` });
  }
  if (!doc) return res.status(404).json({ error: `Chưa có bài tập cho hôm nay (${date}).` });

  const taskById = new Map(doc.tasks.map((t) => [t.id, t]));
  const results = [];
  let totalScore = 0;
  let totalMax = 0;

  for (const [taskId, answer] of Object.entries(answers)) {
    const task = taskById.get(taskId);
    if (!task || (task.type !== 'mcq' && task.type !== 'fill_blank')) continue;
    if (submissionsRepo.hasSubmission(student.id, taskId, date)) {
      results.push({ taskId, skipped: true, reason: 'already_submitted' });
      continue;
    }

    const graded = gradeTask(task, answer);
    totalScore += graded.score;
    totalMax += graded.maxScore;

    submissionsRepo.insert({
      student_id: student.id,
      class_id: student.class_id,
      date,
      level: student.level,
      task_id: taskId,
      task_type: task.type,
      submission_type: 'dashboard',
      raw_content: String(answer),
      status: 'graded',
      score: graded.score,
      max_score: graded.maxScore,
      error_category: task.error_category || null,
      graded_at: new Date().toISOString(),
    });

    // Fire-and-forget mirror to the Sheet; SQLite already holds the truth.
    appendResultRow({
      date,
      studentName: student.full_name,
      classId: student.class_id,
      level: student.level,
      taskId,
      taskType: task.type,
      status: 'graded',
      scoreOrNote: `${graded.score}/${graded.maxScore}`,
    });

    results.push({ taskId, correct: graded.correct, score: graded.score, maxScore: graded.maxScore, expected: graded.correct ? undefined : graded.expected });
  }

  res.json({ totalScore, totalMax, results });
});

module.exports = router;

/**
 * Teacher-facing admin routes (local network use during the class window).
 * GET  /admin/review                    — submissions awaiting teacher review
 * POST /admin/generate-quests?studentId — generate personalised quests for one student
 * POST /admin/generate-quests?classId   — generate for a whole class
 */
const express = require('express');
const studentsRepo = require('../db/repositories/studentsRepo');
const { getDb } = require('../db/db');
const { generateQuestsForStudent } = require('./questGenerator');

const router = express.Router();

router.get('/review', (req, res) => {
  const rows = getDb()
    .prepare(
      `SELECT s.full_name, s.class_id, sub.*
       FROM submissions sub JOIN students s ON s.id = sub.student_id
       WHERE sub.status = 'needs_review'
       ORDER BY sub.created_at DESC LIMIT 100`
    )
    .all();
  res.json({ count: rows.length, submissions: rows });
});

router.post('/generate-quests', express.json(), async (req, res) => {
  const { studentId, classId } = { ...req.query, ...req.body };
  try {
    if (studentId) {
      const result = await generateQuestsForStudent(parseInt(studentId, 10));
      return res.json({ [studentId]: summarize(result) });
    }
    if (classId) {
      const students = studentsRepo.listByClass(classId);
      const results = {};
      for (const student of students) {
        results[`${student.id}:${student.full_name}`] = summarize(await generateQuestsForStudent(student.id));
      }
      return res.json(results);
    }
    res.status(400).json({ error: 'Provide studentId or classId' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

function summarize(result) {
  if (result.skipped) return { skipped: result.skipped };
  return { created: result.created.map((q) => ({ id: q.quest_task_id, category: q.error_category, title: q.task.title })) };
}

module.exports = router;

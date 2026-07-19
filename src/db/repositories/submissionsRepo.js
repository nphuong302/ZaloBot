const { getDb } = require('../db');

function insert(sub) {
  const info = getDb()
    .prepare(
      `INSERT INTO submissions
        (student_id, class_id, date, level, task_id, task_type, submission_type,
         raw_content, photo_path, status, score, max_score, note, confidence, error_category, graded_at)
       VALUES
        (@student_id, @class_id, @date, @level, @task_id, @task_type, @submission_type,
         @raw_content, @photo_path, @status, @score, @max_score, @note, @confidence, @error_category, @graded_at)`
    )
    .run({
      raw_content: null,
      photo_path: null,
      status: 'submitted',
      score: null,
      max_score: null,
      note: null,
      confidence: null,
      error_category: null,
      graded_at: null,
      ...sub,
    });
  return getDb().prepare('SELECT * FROM submissions WHERE id = ?').get(info.lastInsertRowid);
}

function updateGrading(id, { status, score, note, confidence, graded_at }) {
  getDb()
    .prepare(
      `UPDATE submissions SET status = @status, score = COALESCE(@score, score),
        note = COALESCE(@note, note), confidence = COALESCE(@confidence, confidence),
        graded_at = COALESCE(@graded_at, graded_at)
       WHERE id = @id`
    )
    .run({ id, status, score: score ?? null, note: note ?? null, confidence: confidence ?? null, graded_at: graded_at ?? null });
  return getDb().prepare('SELECT * FROM submissions WHERE id = ?').get(id);
}

function listByStudent(studentId, { sinceDate } = {}) {
  if (sinceDate) {
    return getDb()
      .prepare('SELECT * FROM submissions WHERE student_id = ? AND date >= ? ORDER BY created_at')
      .all(studentId, sinceDate);
  }
  return getDb().prepare('SELECT * FROM submissions WHERE student_id = ? ORDER BY created_at').all(studentId);
}

function weakCategories(studentId, limit = 3) {
  return getDb()
    .prepare(
      `SELECT error_category, COUNT(*) AS miss_count
       FROM submissions
       WHERE student_id = ?
         AND error_category IS NOT NULL
         AND (
           (task_type IN ('mcq','fill_blank') AND score < max_score)
           OR status = 'needs_review'
         )
       GROUP BY error_category
       ORDER BY miss_count DESC
       LIMIT ?`
    )
    .all(studentId, limit);
}

function hasSubmission(studentId, taskId, date) {
  return !!getDb()
    .prepare('SELECT 1 FROM submissions WHERE student_id = ? AND task_id = ? AND date = ?')
    .get(studentId, taskId, date);
}

module.exports = { insert, updateGrading, listByStudent, weakCategories, hasSubmission };

const { getDb } = require('../db');

function insert({ student_id, quest_task_id, error_category, task_json }) {
  getDb()
    .prepare(
      `INSERT INTO quests (student_id, quest_task_id, error_category, task_json)
       VALUES (?, ?, ?, ?)`
    )
    .run(student_id, quest_task_id, error_category, JSON.stringify(task_json));
  return findByTaskId(quest_task_id);
}

function findByTaskId(questTaskId) {
  const row = getDb().prepare('SELECT * FROM quests WHERE quest_task_id = ?').get(questTaskId);
  if (row) row.task = JSON.parse(row.task_json);
  return row;
}

function listByStudent(studentId, status) {
  const rows = status
    ? getDb().prepare('SELECT * FROM quests WHERE student_id = ? AND status = ?').all(studentId, status)
    : getDb().prepare('SELECT * FROM quests WHERE student_id = ?').all(studentId);
  for (const row of rows) row.task = JSON.parse(row.task_json);
  return rows;
}

function updateStatus(questTaskId, status) {
  getDb().prepare('UPDATE quests SET status = ? WHERE quest_task_id = ?').run(status, questTaskId);
}

module.exports = { insert, findByTaskId, listByStudent, updateStatus };

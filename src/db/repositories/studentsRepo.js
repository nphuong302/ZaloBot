const { getDb } = require('../db');

function findByZaloId(zaloUserId) {
  return getDb().prepare('SELECT * FROM students WHERE zalo_user_id = ?').get(zaloUserId);
}

function findById(id) {
  return getDb().prepare('SELECT * FROM students WHERE id = ?').get(id);
}

function create(zaloUserId) {
  const info = getDb()
    .prepare("INSERT INTO students (zalo_user_id, onboarding_state) VALUES (?, 'awaiting_name')")
    .run(zaloUserId);
  return findById(info.lastInsertRowid);
}

function update(id, fields) {
  const allowed = ['full_name', 'class_id', 'level', 'onboarding_state'];
  const keys = Object.keys(fields).filter((k) => allowed.includes(k));
  if (keys.length === 0) return findById(id);
  const setClause = keys.map((k) => `${k} = ?`).join(', ');
  getDb()
    .prepare(`UPDATE students SET ${setClause} WHERE id = ?`)
    .run(...keys.map((k) => fields[k]), id);
  return findById(id);
}

function listByClass(classId) {
  return getDb().prepare('SELECT * FROM students WHERE class_id = ?').all(classId);
}

module.exports = { findByZaloId, findById, create, update, listByClass };

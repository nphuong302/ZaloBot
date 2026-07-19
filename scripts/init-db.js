/** Creates/migrates the SQLite database. Safe to run repeatedly. */
const { getDb } = require('../src/db/db');

const db = getDb();
const tables = db
  .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
  .all()
  .map((r) => r.name);
console.log(`Database ready. Tables: ${tables.join(', ')}`);

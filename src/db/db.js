const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const config = require('../../config/config');

let db;

function getDb() {
  if (!db) {
    fs.mkdirSync(config.paths.dataDir, { recursive: true });
    db = new Database(config.paths.dbFile);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    migrate(db);
  }
  return db;
}

function migrate(database) {
  const dir = path.join(__dirname, 'migrations');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  for (const file of files) {
    database.exec(fs.readFileSync(path.join(dir, file), 'utf8'));
  }
}

module.exports = { getDb };

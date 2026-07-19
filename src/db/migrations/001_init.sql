CREATE TABLE IF NOT EXISTS students (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  zalo_user_id TEXT UNIQUE NOT NULL,
  full_name TEXT,
  class_id TEXT,
  level TEXT,
  onboarding_state TEXT DEFAULT 'new', -- new | awaiting_name | awaiting_class | awaiting_level | ready
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS submissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL REFERENCES students(id),
  class_id TEXT NOT NULL,
  date TEXT NOT NULL,
  level TEXT NOT NULL,
  task_id TEXT NOT NULL,
  task_type TEXT NOT NULL,          -- mcq | fill_blank | open_text | photo_submit | quest
  submission_type TEXT NOT NULL,    -- dashboard | text | photo
  raw_content TEXT,
  photo_path TEXT,
  status TEXT NOT NULL DEFAULT 'submitted', -- submitted | graded | needs_review
  score REAL,
  max_score REAL,
  note TEXT,
  confidence REAL,
  error_category TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  graded_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_submissions_student ON submissions(student_id, date);
CREATE INDEX IF NOT EXISTS idx_submissions_category ON submissions(student_id, error_category);

CREATE TABLE IF NOT EXISTS quests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL REFERENCES students(id),
  quest_task_id TEXT UNIQUE NOT NULL,
  error_category TEXT,
  task_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'assigned', -- assigned | submitted | graded | needs_review
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS zalo_tokens (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  access_token TEXT,
  refresh_token TEXT,
  expires_at TEXT
);

CREATE TABLE IF NOT EXISTS pending_submission (
  student_id INTEGER PRIMARY KEY REFERENCES students(id),
  task_id TEXT NOT NULL,
  class_id TEXT NOT NULL,
  date TEXT NOT NULL,
  level TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, department TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('employee','leader','operator')), manager_id TEXT REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS requests (
  id TEXT PRIMARY KEY, number TEXT UNIQUE NOT NULL, title TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '', category TEXT NOT NULL DEFAULT '系统优化',
  priority TEXT NOT NULL DEFAULT '普通', expected_date TEXT NOT NULL DEFAULT '',
  benefit TEXT NOT NULL DEFAULT '', owner_id TEXT NOT NULL REFERENCES users(id),
  approver_id TEXT NOT NULL REFERENCES users(id), assignee_id TEXT REFERENCES users(id),
  status TEXT NOT NULL CHECK(status IN ('draft','pending','approved','processing','completed','rejected','withdrawn')),
  version INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT, request_id TEXT NOT NULL REFERENCES requests(id),
  actor_id TEXT NOT NULL REFERENCES users(id), action TEXT NOT NULL,
  comment TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT, request_id TEXT NOT NULL REFERENCES requests(id),
  recipient_id TEXT NOT NULL REFERENCES users(id), event_id INTEGER NOT NULL REFERENCES events(id),
  channel TEXT NOT NULL DEFAULT 'wecom_mock', status TEXT NOT NULL DEFAULT 'simulated',
  content TEXT NOT NULL, created_at TEXT NOT NULL, UNIQUE(event_id, recipient_id)
);
CREATE INDEX IF NOT EXISTS requests_owner ON requests(owner_id, status);
CREATE INDEX IF NOT EXISTS requests_approver ON requests(approver_id, status);
CREATE INDEX IF NOT EXISTS events_request ON events(request_id, id);

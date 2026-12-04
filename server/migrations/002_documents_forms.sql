CREATE TABLE sop_documents (
 id TEXT PRIMARY KEY, title TEXT NOT NULL, department TEXT NOT NULL,
 owner_id TEXT NOT NULL REFERENCES users(id), status TEXT NOT NULL DEFAULT 'draft',
 markdown TEXT NOT NULL DEFAULT '', version INTEGER NOT NULL DEFAULT 1,
 published_version INTEGER, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE sop_versions (
 id INTEGER PRIMARY KEY AUTOINCREMENT, document_id TEXT NOT NULL REFERENCES sop_documents(id),
 revision INTEGER NOT NULL, title TEXT NOT NULL, markdown TEXT NOT NULL,
 published_by TEXT NOT NULL REFERENCES users(id), created_at TEXT NOT NULL,
 sync_status TEXT NOT NULL DEFAULT 'not_synced', UNIQUE(document_id,revision)
);
CREATE TABLE form_templates (
 id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
 fields TEXT NOT NULL, published INTEGER NOT NULL DEFAULT 0,
 version INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE form_instances (
 id TEXT PRIMARY KEY, template_id TEXT NOT NULL REFERENCES form_templates(id),
 title TEXT NOT NULL, template_snapshot TEXT NOT NULL, owner_id TEXT NOT NULL REFERENCES users(id),
 leader_id TEXT NOT NULL REFERENCES users(id), operator_id TEXT NOT NULL REFERENCES users(id),
 data TEXT NOT NULL DEFAULT '{}', status TEXT NOT NULL DEFAULT 'draft',
 version INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE activity (
 id INTEGER PRIMARY KEY AUTOINCREMENT, entity_type TEXT NOT NULL, entity_id TEXT NOT NULL,
 actor_id TEXT NOT NULL REFERENCES users(id), action TEXT NOT NULL, comment TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL
);
CREATE TABLE message_outbox (
 id INTEGER PRIMARY KEY AUTOINCREMENT, entity_type TEXT NOT NULL, entity_id TEXT NOT NULL,
 recipient_id TEXT NOT NULL REFERENCES users(id), content TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'simulated', created_at TEXT NOT NULL
);

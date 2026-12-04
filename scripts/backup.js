import { DatabaseSync, backup } from "node:sqlite";
import { mkdirSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
const source = process.env.DATABASE_PATH || "./data/development.sqlite";
const destination = process.argv[2];
if (
  !destination ||
  !existsSync(source) ||
  resolve(source) === resolve(destination) ||
  existsSync(destination)
) {
  console.error(
    "Usage: node --env-file-if-exists=.env scripts/backup.js <new-backup-file>. Source must exist and destination must not exist.",
  );
  process.exit(1);
}
mkdirSync(dirname(destination), { recursive: true });
const db = new DatabaseSync(source, { readOnly: true });
try {
  await backup(db, destination);
  console.log(`Backup saved: ${destination}`);
} finally {
  db.close();
}

import Database from "better-sqlite3";
import fs from "node:fs";
import { config } from "./config";

declare global {
  var __leadDb: Database.Database | undefined;
}

const MIGRATIONS: string[] = [
  `CREATE TABLE users (
     email       TEXT PRIMARY KEY,
     name        TEXT NOT NULL,
     created_at  TEXT NOT NULL,
     last_login  TEXT NOT NULL
   );
   CREATE TABLE recordings (
     id                    TEXT PRIMARY KEY,
     owner_email           TEXT NOT NULL REFERENCES users(email),
     lead_name             TEXT NOT NULL DEFAULT '',
     company               TEXT NOT NULL DEFAULT '',
     original_filename     TEXT NOT NULL,
     stored_filename       TEXT NOT NULL,
     mime_type             TEXT NOT NULL,
     size_bytes            INTEGER NOT NULL,
     duration_seconds      REAL,
     status                TEXT NOT NULL DEFAULT 'queued',
     error                 TEXT,
     transcript_json       TEXT,
     summary_json          TEXT,
     qualification         TEXT NOT NULL DEFAULT 'pending',
     qualification_reason  TEXT NOT NULL DEFAULT '',
     qualification_notes   TEXT NOT NULL DEFAULT '',
     qualified_by          TEXT,
     qualified_at          TEXT,
     created_at            TEXT NOT NULL,
     updated_at            TEXT NOT NULL
   );
   CREATE INDEX recordings_created ON recordings(created_at DESC);
   CREATE INDEX recordings_owner ON recordings(owner_email);`,
];

function migrate(db: Database.Database) {
  const current = db.pragma("user_version", { simple: true }) as number;
  for (let v = current; v < MIGRATIONS.length; v++) {
    db.transaction(() => {
      db.exec(MIGRATIONS[v]);
      db.pragma(`user_version = ${v + 1}`);
    })();
  }
}

export function getDb(): Database.Database {
  if (!globalThis.__leadDb) {
    fs.mkdirSync(config.dataDir, { recursive: true });
    const db = new Database(config.databasePath);
    db.pragma("journal_mode = WAL");
    db.pragma("foreign_keys = ON");
    migrate(db);
    globalThis.__leadDb = db;
  }
  return globalThis.__leadDb;
}

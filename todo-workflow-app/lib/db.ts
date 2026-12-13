import type Database from "better-sqlite3"
import fs from "node:fs"
import { createRequire } from "node:module"
import path from "node:path"

const DATA_DIR = path.join(process.cwd(), ".data")
const DB_PATH = path.join(DATA_DIR, "dev.db")

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  passwordHash TEXT NOT NULL,
  createdAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  appType TEXT NOT NULL,
  techStack TEXT NOT NULL DEFAULT '',
  deadline TEXT,
  phaseLock INTEGER NOT NULL DEFAULT 1,
  createdAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS phases (
  id TEXT PRIMARY KEY,
  projectId TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  "order" INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  notes TEXT NOT NULL DEFAULT '',
  deadline TEXT,
  prompt TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  phaseId TEXT NOT NULL REFERENCES phases(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0,
  priority TEXT NOT NULL DEFAULT 'medium',
  "order" INTEGER NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT '',
  groupName TEXT
);

CREATE TABLE IF NOT EXISTS templates (
  id TEXT PRIMARY KEY,
  appType TEXT NOT NULL,
  phaseName TEXT NOT NULL,
  tasks TEXT NOT NULL,
  updatedAt TEXT NOT NULL,
  UNIQUE(appType, phaseName)
);

CREATE INDEX IF NOT EXISTS idx_projects_user ON projects(userId);
CREATE INDEX IF NOT EXISTS idx_phases_project ON phases(projectId);
CREATE INDEX IF NOT EXISTS idx_tasks_phase ON tasks(phaseId);
CREATE INDEX IF NOT EXISTS idx_templates_app_type ON templates(appType);

CREATE TABLE IF NOT EXISTS activities (
  id TEXT PRIMARY KEY,
  projectId TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  createdAt TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_activities_project ON activities(projectId, createdAt DESC);
`

/** Columns added after the first release; SQLite needs an explicit ALTER TABLE. */
const ADDED_COLUMNS: { table: string; column: string; definition: string }[] = [
  { table: "phases", column: "deadline", definition: "TEXT" },
  { table: "phases", column: "prompt", definition: "TEXT NOT NULL DEFAULT ''" },
]

function migrate(db: Database.Database): void {
  for (const { table, column, definition } of ADDED_COLUMNS) {
    const columns = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]
    if (!columns.some((c) => c.name === column)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`)
    }
  }
}

type Global = typeof globalThis & { __dfwDb?: Database.Database }

export function getDb(): Database.Database {
  const g = globalThis as Global
  if (g.__dfwDb) return g.__dfwDb

  fs.mkdirSync(DATA_DIR, { recursive: true })
  const require = createRequire(import.meta.url)
  const BetterSqlite3 = require("better-sqlite3") as typeof Database
  const db = new BetterSqlite3(DB_PATH)
  db.pragma("journal_mode = WAL")
  db.pragma("foreign_keys = ON")
  db.exec(SCHEMA)
  migrate(db)
  g.__dfwDb = db
  return db
}

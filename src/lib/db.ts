import Database from "better-sqlite3";
import path from "path";

const DB_PATH = path.join(process.cwd(), "job_crm.db");

let _db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!_db) {
    _db = new Database(DB_PATH);
    _db.pragma("journal_mode = WAL");
    _db.pragma("foreign_keys = ON");
    initSchema(_db);
  }
  return _db;
}

function initSchema(db: Database.Database) {
  const tables = (
    db
      .prepare("SELECT name FROM sqlite_master WHERE type='table'")
      .all() as { name: string }[]
  ).map((t) => t.name);

  const isV1 =
    tables.includes("companies") && !tables.includes("roles");
  const isFresh = !tables.includes("companies");

  if (isFresh) {
    createV2Schema(db);
  } else if (isV1) {
    migrateV1ToV2(db);
  }
  // Always ensure newer tables exist (idempotent — safe to run on every startup)
  ensureLatestTables(db);
}

function ensureLatestTables(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS gmail_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      access_token TEXT NOT NULL,
      refresh_token TEXT NOT NULL,
      expiry_date INTEGER NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sync_state (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
}

function createV2Schema(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS companies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS roles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
      title TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'interested' CHECK(status IN ('interested', 'applied', 'rejected')),
      jd TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS contacts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
      name TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS resumes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
      filename TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS base_resume (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT NOT NULL,
      content TEXT NOT NULL,
      uploaded_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS gmail_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      access_token TEXT NOT NULL,
      refresh_token TEXT NOT NULL,
      expiry_date INTEGER NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sync_state (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
}

function migrateV1ToV2(db: Database.Database) {
  // Create new tables
  db.exec(`
    CREATE TABLE IF NOT EXISTS roles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
      title TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'interested' CHECK(status IN ('interested', 'applied', 'rejected')),
      jd TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS base_resume (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT NOT NULL,
      content TEXT NOT NULL,
      uploaded_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS gmail_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      access_token TEXT NOT NULL,
      refresh_token TEXT NOT NULL,
      expiry_date INTEGER NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sync_state (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  // Migrate each old company into a role (one per company)
  const companyColumns = (
    db.prepare("PRAGMA table_info(companies)").all() as { name: string }[]
  ).map((c) => c.name);

  if (companyColumns.includes("jd")) {
    db.exec(`
      INSERT INTO roles (company_id, title, status, jd, notes, created_at, updated_at)
      SELECT id,
             'Default Role',
             COALESCE(status, 'interested'),
             COALESCE(jd, ''),
             COALESCE(notes, ''),
             created_at,
             updated_at
      FROM companies
    `);
  }

  // Migrate old resumes (company_id → role_id via the role we just created)
  const resumeColumns = (
    db.prepare("PRAGMA table_info(resumes)").all() as { name: string }[]
  ).map((c) => c.name);

  if (resumeColumns.includes("company_id")) {
    db.exec(`
      CREATE TABLE resumes_v2 (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
        filename TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      INSERT INTO resumes_v2 (id, role_id, filename, content, created_at)
      SELECT r.id, roles.id, r.filename, r.content, r.created_at
      FROM resumes r
      JOIN roles ON roles.company_id = r.company_id;

      DROP TABLE resumes;
      ALTER TABLE resumes_v2 RENAME TO resumes;
    `);
  }

  // Remove old columns from companies
  if (companyColumns.includes("jd")) {
    db.exec("ALTER TABLE companies DROP COLUMN jd");
  }
  if (companyColumns.includes("status")) {
    db.exec("ALTER TABLE companies DROP COLUMN status");
  }
}

// ─── Types ────────────────────────────────────────────────────────────────────

export type CompanyStatus = "interested" | "applied" | "rejected";

export interface Company {
  id: number;
  name: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface CompanyWithRoles extends Company {
  roles: RoleSummary[];
}

export interface Role {
  id: number;
  company_id: number;
  title: string;
  status: CompanyStatus;
  jd: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface RoleSummary {
  id: number;
  title: string;
  status: CompanyStatus;
}

export interface Contact {
  id: number;
  company_id: number;
  name: string;
  role: string;
  email: string;
}

export interface Resume {
  id: number;
  role_id: number;
  filename: string;
  content: string;
  created_at: string;
}

export interface BaseResume {
  id: number;
  filename: string;
  content: string;
  uploaded_at: string;
}

export interface GmailToken {
  id: number;
  access_token: string;
  refresh_token: string;
  expiry_date: number;
  email: string;
}

export interface SyncResult {
  updatedRoles: number;
  emailsScanned: number;
  lastSyncAt: string;
}

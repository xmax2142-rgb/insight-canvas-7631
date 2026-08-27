/**
 * Generates the SQLite schema + seed data for the local dev database.
 *
 * Usage:
 *   npm run db:generate     # (re)writes db/cybergrc.sql from the app's mock/seed data
 *
 * db/cybergrc.sql is the single source of truth the local API server (server/db.ts)
 * executes to bootstrap db/cybergrc.db the first time the dev server runs. Delete
 * db/cybergrc.db and re-run `npm run dev` to reset local data back to this seed.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { mockUsers, mockRemediationItems } from "../src/lib/mockData";
import { mockComplianceSystems } from "../src/data/mockComplianceSystems";
import { mockEvents } from "../src/data/mockEvents";
import { DEFAULT_EMAIL_SETTINGS } from "../src/lib/emailTemplates";
import { initialNotes, initialTasks } from "../src/stores/appStore";

const q = (v: unknown) => {
  if (v === null || v === undefined) return "NULL";
  return `'${String(v).replace(/'/g, "''")}'`;
};
const qJson = (v: unknown) => `'${JSON.stringify(v).replace(/'/g, "''")}'`;

const rows: string[] = [];
const insertBlob = (table: string, items: { id: string }[]) => {
  for (const item of items) {
    rows.push(`INSERT INTO ${table} (id, data) VALUES (${q(item.id)}, ${qJson(item)});`);
  }
};

const schema = `
PRAGMA foreign_keys = ON;

DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS remediation_items;
DROP TABLE IF EXISTS events;
DROP TABLE IF EXISTS notes;
DROP TABLE IF EXISTS tasks;
DROP TABLE IF EXISTS violations;
DROP TABLE IF EXISTS compliance_systems;
DROP TABLE IF EXISTS settings;

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT,
  role TEXT,
  avatar TEXT
);

-- Every resource table below stores one row per entity as a full JSON blob
-- in \`data\`. Nothing in the app queries these relationally, so a uniform
-- shape keeps the local CRUD API simple while still being real, persistent,
-- inspectable SQLite (e.g. \`select json_extract(data, '$.title') from ...\`).
CREATE TABLE remediation_items (id TEXT PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE events (id TEXT PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE notes (id TEXT PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE tasks (id TEXT PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE violations (id TEXT PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE compliance_systems (id TEXT PRIMARY KEY, data TEXT NOT NULL);

CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
`.trim();

// users (reference data only — not mutated via the API)
for (const u of mockUsers) {
  rows.push(
    `INSERT INTO users (id, name, email, role, avatar) VALUES (${q(u.id)}, ${q(u.name)}, ${q(u.email ?? null)}, ${q(u.role ?? null)}, ${q((u as any).avatar ?? null)});`,
  );
}

insertBlob("remediation_items", mockRemediationItems);
insertBlob("events", mockEvents);
insertBlob("notes", initialNotes);
insertBlob("tasks", initialTasks);
insertBlob("compliance_systems", mockComplianceSystems);
// violations start empty — there's no seed data for them today (they've always
// been purely user-created), matching prior behavior.

rows.push(`INSERT INTO settings (key, value) VALUES ('email_settings', ${qJson(DEFAULT_EMAIL_SETTINGS)});`);

mkdirSync("db", { recursive: true });
const sql = `${schema}\n\nBEGIN TRANSACTION;\n${rows.join("\n")}\nCOMMIT;\n`;
writeFileSync("db/cybergrc.sql", sql);
console.log(`Wrote db/cybergrc.sql (${rows.length} rows)`);

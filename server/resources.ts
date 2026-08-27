import type { DatabaseSync } from "node:sqlite";

// Every resource table has the shape (id TEXT PRIMARY KEY, data TEXT NOT NULL),
// storing the full JSON-serialized entity. Nothing in the app queries these
// relationally, so a uniform blob-per-row shape keeps the CRUD layer generic
// while still being a real, persistent, inspectable SQLite database.
export const RESOURCE_TABLES: Record<string, string> = {
  "remediation-items": "remediation_items",
  "events": "events",
  "notes": "notes",
  "tasks": "tasks",
  "violations": "violations",
  "compliance-systems": "compliance_systems",
};

export function listBlob(db: DatabaseSync, table: string): unknown[] {
  const rows = db.prepare(`SELECT data FROM ${table}`).all() as { data: string }[];
  return rows.map((r) => JSON.parse(r.data));
}

export function upsertBlob(db: DatabaseSync, table: string, item: any): unknown {
  db.prepare(
    `INSERT INTO ${table} (id, data) VALUES (?, ?)
     ON CONFLICT(id) DO UPDATE SET data = excluded.data`,
  ).run(item.id, JSON.stringify(item));
  return item;
}

export function deleteBlob(db: DatabaseSync, table: string, id: string): boolean {
  const info = db.prepare(`DELETE FROM ${table} WHERE id = ?`).run(id);
  return info.changes > 0;
}

export function getSetting(db: DatabaseSync, key: string): unknown | null {
  const row = db.prepare(`SELECT value FROM settings WHERE key = ?`).get(key) as { value: string } | undefined;
  return row ? JSON.parse(row.value) : null;
}

export function setSetting(db: DatabaseSync, key: string, value: unknown): unknown {
  db.prepare(
    `INSERT INTO settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
  ).run(key, JSON.stringify(value));
  return value;
}

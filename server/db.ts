import { DatabaseSync } from "node:sqlite";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";

const DB_DIR = path.resolve(process.cwd(), "db");
const DB_PATH = path.join(DB_DIR, "cybergrc.db");
const SCHEMA_PATH = path.join(DB_DIR, "cybergrc.sql");

let db: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (db) return db;

  mkdirSync(DB_DIR, { recursive: true });
  const isNew = !existsSync(DB_PATH);
  db = new DatabaseSync(DB_PATH);
  db.exec("PRAGMA journal_mode = WAL");
  db.exec("PRAGMA foreign_keys = ON");

  if (isNew) {
    const schema = readFileSync(SCHEMA_PATH, "utf8");
    db.exec(schema);
    console.log(`[db] bootstrapped ${DB_PATH} from ${SCHEMA_PATH}`);
  }

  return db;
}

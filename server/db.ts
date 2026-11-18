import { DatabaseSync } from 'node:sqlite';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

export type RegistrationStatus = 'Approved' | 'Reviewed' | 'Pending';

export interface RegistrationRow {
  id: string;
  registration_code: string;
  full_name: string;
  ig_username: string;
  ig_followers: number;
  tiktok_username: string;
  tiktok_followers: number;
  total_followers: number;
  whatsapp: string;
  city: string;
  content_niche: string;
  proof_file: string;
  proof_original_name: string;
  status: RegistrationStatus;
  sheet_synced: number;
  created_at: string;
}

export type NewRegistration = Omit<
  RegistrationRow,
  'id' | 'registration_code' | 'status' | 'sheet_synced' | 'created_at'
>;

export const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(process.cwd(), 'data'));
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');

fs.mkdirSync(UPLOAD_DIR, { recursive: true, mode: 0o700 });

const db = new DatabaseSync(path.join(DATA_DIR, 'jaseu.sqlite'));
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS registrations (
    id                  TEXT PRIMARY KEY,
    registration_code   TEXT NOT NULL UNIQUE,
    full_name           TEXT NOT NULL,
    ig_username         TEXT NOT NULL,
    ig_followers        INTEGER NOT NULL DEFAULT 0,
    tiktok_username     TEXT NOT NULL,
    tiktok_followers    INTEGER NOT NULL DEFAULT 0,
    total_followers     INTEGER NOT NULL DEFAULT 0,
    whatsapp            TEXT NOT NULL DEFAULT '-',
    city                TEXT NOT NULL DEFAULT 'Indonesia',
    content_niche       TEXT NOT NULL DEFAULT '',
    proof_file          TEXT NOT NULL,
    proof_original_name TEXT NOT NULL DEFAULT '',
    status              TEXT NOT NULL DEFAULT 'Pending'
                        CHECK (status IN ('Pending','Reviewed','Approved')),
    sheet_synced        INTEGER NOT NULL DEFAULT 0,
    created_at          TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_reg_created ON registrations (created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_reg_unsynced ON registrations (sheet_synced);

  CREATE TABLE IF NOT EXISTS config (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`);

export function listRegistrations(): RegistrationRow[] {
  return db
    .prepare('SELECT * FROM registrations ORDER BY created_at DESC')
    .all() as unknown as RegistrationRow[];
}

export function getRegistration(id: string): RegistrationRow | undefined {
  return db.prepare('SELECT * FROM registrations WHERE id = ?').get(id) as unknown as
    | RegistrationRow
    | undefined;
}

export function insertRegistration(data: NewRegistration): RegistrationRow {
  const stmt = db.prepare(`
    INSERT INTO registrations
      (id, registration_code, full_name, ig_username, ig_followers, tiktok_username,
       tiktok_followers, total_followers, whatsapp, city, content_niche,
       proof_file, proof_original_name, status, sheet_synced, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending', 0, ?)
  `);
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  for (let attempt = 0; attempt < 20; attempt++) {
    const code = `JHA-2026-${crypto.randomInt(1000, 10000)}`;
    try {
      stmt.run(
        id, code, data.full_name, data.ig_username, data.ig_followers, data.tiktok_username,
        data.tiktok_followers, data.total_followers, data.whatsapp, data.city, data.content_niche,
        data.proof_file, data.proof_original_name, createdAt
      );
      return getRegistration(id)!;
    } catch (err: any) {
      if (!String(err?.message).includes('UNIQUE')) throw err;
    }
  }
  throw new Error('Gagal membuat kode registrasi unik.');
}

export function updateStatus(id: string, status: RegistrationStatus): RegistrationRow | undefined {
  db.prepare('UPDATE registrations SET status = ? WHERE id = ?').run(status, id);
  return getRegistration(id);
}

export function deleteRegistration(id: string): RegistrationRow | undefined {
  const row = getRegistration(id);
  if (row) db.prepare('DELETE FROM registrations WHERE id = ?').run(id);
  return row;
}

export function listUnsynced(): RegistrationRow[] {
  return db
    .prepare('SELECT * FROM registrations WHERE sheet_synced = 0 ORDER BY created_at ASC')
    .all() as unknown as RegistrationRow[];
}

export function markSynced(id: string) {
  db.prepare('UPDATE registrations SET sheet_synced = 1 WHERE id = ?').run(id);
}

export function getConfigMap(): Record<string, string> {
  const rows = db.prepare('SELECT key, value FROM config').all() as unknown as {
    key: string;
    value: string;
  }[];
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

export function setConfigValue(key: string, value: string) {
  db.prepare(
    'INSERT INTO config (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  ).run(key, value);
}

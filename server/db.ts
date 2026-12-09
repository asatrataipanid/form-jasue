import { DatabaseSync } from 'node:sqlite';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {
  CampaignDraft,
  DEFAULT_FIELD_IDS,
  DEFAULT_PAGE,
  DEFAULT_SCHEMA,
  FormSchema,
  PageConfig,
  SubmissionSummary,
} from '../shared/form';

export type RegistrationStatus = 'Approved' | 'Reviewed' | 'Pending';
export const CAMPAIGN_ID = 'campaign-default';
export const CAMPAIGN_SLUG = 'jaseu-hairglow-affair';
export const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(process.cwd(), 'data'));
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
export const ASSET_DIR = path.join(DATA_DIR, 'campaign-assets');

fs.mkdirSync(UPLOAD_DIR, { recursive: true, mode: 0o700 });
fs.mkdirSync(ASSET_DIR, { recursive: true, mode: 0o700 });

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

  CREATE TABLE IF NOT EXISTS config (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS campaigns (
    id                    TEXT PRIMARY KEY,
    slug                  TEXT NOT NULL UNIQUE,
    name                  TEXT NOT NULL,
    draft_schema_json     TEXT NOT NULL,
    draft_page_json       TEXT NOT NULL,
    published_version_id  TEXT,
    manually_open         INTEGER NOT NULL DEFAULT 1,
    opens_at              TEXT,
    closes_at             TEXT,
    external_gform_url    TEXT NOT NULL DEFAULT '',
    draft_revision        INTEGER NOT NULL DEFAULT 1,
    created_at            TEXT NOT NULL,
    updated_at            TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS form_versions (
    id                 TEXT PRIMARY KEY,
    campaign_id        TEXT NOT NULL,
    version_number     INTEGER NOT NULL,
    schema_json        TEXT NOT NULL,
    page_json          TEXT NOT NULL,
    source_version_id  TEXT,
    published_at       TEXT NOT NULL,
    UNIQUE (campaign_id, version_number),
    FOREIGN KEY (campaign_id) REFERENCES campaigns(id),
    FOREIGN KEY (source_version_id) REFERENCES form_versions(id)
  );

  CREATE TABLE IF NOT EXISTS submissions (
    id                 TEXT PRIMARY KEY,
    registration_code  TEXT NOT NULL UNIQUE,
    campaign_id        TEXT NOT NULL,
    form_version_id    TEXT NOT NULL,
    identity_value     TEXT NOT NULL,
    answers_json       TEXT NOT NULL,
    status             TEXT NOT NULL DEFAULT 'Pending'
                       CHECK (status IN ('Pending','Reviewed','Approved')),
    sheet_synced       INTEGER NOT NULL DEFAULT 0,
    created_at         TEXT NOT NULL,
    FOREIGN KEY (campaign_id) REFERENCES campaigns(id),
    FOREIGN KEY (form_version_id) REFERENCES form_versions(id)
  );

  CREATE TABLE IF NOT EXISTS submission_files (
    id              TEXT PRIMARY KEY,
    submission_id   TEXT NOT NULL,
    field_id        TEXT NOT NULL,
    stored_name     TEXT NOT NULL UNIQUE,
    original_name   TEXT NOT NULL,
    mime_type       TEXT NOT NULL,
    size_bytes      INTEGER NOT NULL,
    created_at      TEXT NOT NULL,
    UNIQUE (submission_id, field_id),
    FOREIGN KEY (submission_id) REFERENCES submissions(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS campaign_assets (
    id              TEXT PRIMARY KEY,
    campaign_id     TEXT NOT NULL,
    kind            TEXT NOT NULL CHECK (kind IN ('banner')),
    stored_name     TEXT NOT NULL UNIQUE,
    original_name   TEXT NOT NULL,
    mime_type       TEXT NOT NULL,
    size_bytes      INTEGER NOT NULL,
    created_at      TEXT NOT NULL,
    FOREIGN KEY (campaign_id) REFERENCES campaigns(id)
  );

  CREATE TABLE IF NOT EXISTS sheet_columns (
    campaign_id     TEXT NOT NULL,
    field_id        TEXT NOT NULL,
    column_index    INTEGER NOT NULL,
    header_label    TEXT NOT NULL,
    created_at      TEXT NOT NULL,
    PRIMARY KEY (campaign_id, field_id),
    UNIQUE (campaign_id, column_index),
    FOREIGN KEY (campaign_id) REFERENCES campaigns(id)
  );

  CREATE INDEX IF NOT EXISTS idx_submissions_created ON submissions (created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_submissions_status ON submissions (status);
  CREATE INDEX IF NOT EXISTS idx_submissions_sync ON submissions (sheet_synced);
  CREATE INDEX IF NOT EXISTS idx_submission_files_submission ON submission_files (submission_id);
`);

const parse = <T>(value: string): T => JSON.parse(value) as T;
const stringify = (value: unknown) => JSON.stringify(value);
const now = () => new Date().toISOString();

function configMap(): Record<string, string> {
  const rows = db.prepare('SELECT key, value FROM config').all() as unknown as Array<{ key: string; value: string }>;
  return Object.fromEntries(rows.map((row) => [row.key, row.value]));
}

function bootstrapCampaign() {
  const existing = db.prepare('SELECT id FROM campaigns WHERE id = ?').get(CAMPAIGN_ID);
  if (existing) return;
  const config = configMap();
  const minFollowers = Number(process.env.MIN_FOLLOWERS) || 3000;
  const schema: FormSchema = structuredClone(DEFAULT_SCHEMA);
  schema.rules[0].minimum = minFollowers;
  schema.rules[0].failureMessage = `Persyaratan minimal adalah ${minFollowers.toLocaleString('id-ID')} followers gabungan Instagram dan TikTok.`;
  const page: PageConfig = {
    ...DEFAULT_PAGE,
    officialIgHandle: config.officialIgHandle || DEFAULT_PAGE.officialIgHandle,
    officialIgUrl: `https://instagram.com/${(config.officialIgHandle || DEFAULT_PAGE.officialIgHandle).replace(/^@/, '')}`,
  };
  const createdAt = now();
  const versionId = 'form-version-1';
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(`INSERT INTO campaigns
      (id, slug, name, draft_schema_json, draft_page_json, published_version_id, manually_open,
       external_gform_url, draft_revision, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, 1, ?, 1, ?, ?)`)
      .run(CAMPAIGN_ID, CAMPAIGN_SLUG, page.title, stringify(schema), stringify(page), versionId,
        config.externalGFormUrl || '', createdAt, createdAt);
    db.prepare(`INSERT INTO form_versions
      (id, campaign_id, version_number, schema_json, page_json, published_at)
      VALUES (?, ?, 1, ?, ?, ?)`)
      .run(versionId, CAMPAIGN_ID, stringify(schema), stringify(page), createdAt);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function migrateLegacyRegistrations() {
  const rows = db.prepare('SELECT * FROM registrations ORDER BY created_at ASC').all() as unknown as any[];
  if (!rows.length) return;
  db.exec('BEGIN IMMEDIATE');
  try {
    for (const row of rows) {
      const answers = {
        [DEFAULT_FIELD_IDS.fullName]: row.full_name,
        [DEFAULT_FIELD_IDS.igUsername]: row.ig_username,
        [DEFAULT_FIELD_IDS.igFollowers]: row.ig_followers,
        [DEFAULT_FIELD_IDS.tiktokUsername]: row.tiktok_username,
        [DEFAULT_FIELD_IDS.tiktokFollowers]: row.tiktok_followers,
      };
      db.prepare(`INSERT OR IGNORE INTO submissions
        (id, registration_code, campaign_id, form_version_id, identity_value, answers_json,
         status, sheet_synced, created_at)
        VALUES (?, ?, ?, 'form-version-1', ?, ?, ?, ?, ?)`)
        .run(row.id, row.registration_code, CAMPAIGN_ID, row.full_name, stringify(answers),
          row.status, row.sheet_synced, row.created_at);
      if (row.proof_file) {
        const filePath = path.join(UPLOAD_DIR, path.basename(row.proof_file));
        const size = fs.existsSync(filePath) ? fs.statSync(filePath).size : 0;
        const ext = path.extname(row.proof_file).toLowerCase();
        const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
        db.prepare(`INSERT OR IGNORE INTO submission_files
          (id, submission_id, field_id, stored_name, original_name, mime_type, size_bytes, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
          .run(`legacy-file-${row.id}`, row.id, DEFAULT_FIELD_IDS.followProof, row.proof_file,
            row.proof_original_name || row.proof_file, mime, size, row.created_at);
      }
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

bootstrapCampaign();
migrateLegacyRegistrations();

export function getCampaignDraft(): CampaignDraft {
  const row = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(CAMPAIGN_ID) as any;
  return {
    schema: parse(row.draft_schema_json),
    page: parse(row.draft_page_json),
    revision: row.draft_revision,
    manuallyOpen: !!row.manually_open,
    opensAt: row.opens_at,
    closesAt: row.closes_at,
    externalGFormUrl: row.external_gform_url,
  };
}

export function saveCampaignDraft(input: Omit<CampaignDraft, 'revision'>, expectedRevision?: number): CampaignDraft {
  const current = getCampaignDraft();
  if (expectedRevision !== undefined && current.revision !== expectedRevision) {
    throw new Error('DRAFT_CONFLICT');
  }
  db.prepare(`UPDATE campaigns SET draft_schema_json = ?, draft_page_json = ?, manually_open = ?,
    opens_at = ?, closes_at = ?, external_gform_url = ?, draft_revision = draft_revision + 1,
    updated_at = ? WHERE id = ?`)
    .run(stringify(input.schema), stringify(input.page), input.manuallyOpen ? 1 : 0,
      input.opensAt, input.closesAt, input.externalGFormUrl || '', now(), CAMPAIGN_ID);
  return getCampaignDraft();
}

export interface VersionRow {
  id: string;
  campaign_id: string;
  version_number: number;
  schema_json: string;
  page_json: string;
  source_version_id: string | null;
  published_at: string;
}

export function getPublishedVersion(): VersionRow {
  return db.prepare(`SELECT v.* FROM form_versions v
    JOIN campaigns c ON c.published_version_id = v.id WHERE c.id = ?`).get(CAMPAIGN_ID) as unknown as VersionRow;
}

export function getVersion(id: string): VersionRow | undefined {
  return db.prepare('SELECT * FROM form_versions WHERE id = ?').get(id) as unknown as VersionRow | undefined;
}

export function listVersions(): VersionRow[] {
  return db.prepare('SELECT * FROM form_versions WHERE campaign_id = ? ORDER BY version_number DESC')
    .all(CAMPAIGN_ID) as unknown as VersionRow[];
}

export function publishDraft(sourceVersionId?: string): VersionRow {
  const draft = getCampaignDraft();
  const next = Number((db.prepare('SELECT COALESCE(MAX(version_number), 0) AS n FROM form_versions WHERE campaign_id = ?')
    .get(CAMPAIGN_ID) as any).n) + 1;
  const id = crypto.randomUUID();
  const publishedAt = now();
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(`INSERT INTO form_versions
      (id, campaign_id, version_number, schema_json, page_json, source_version_id, published_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)`)
      .run(id, CAMPAIGN_ID, next, stringify(draft.schema), stringify(draft.page), sourceVersionId || null, publishedAt);
    db.prepare('UPDATE campaigns SET published_version_id = ?, updated_at = ? WHERE id = ?')
      .run(id, publishedAt, CAMPAIGN_ID);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
  return getVersion(id)!;
}

export function restoreVersionToDraft(id: string): CampaignDraft | undefined {
  const version = getVersion(id);
  if (!version) return undefined;
  db.prepare(`UPDATE campaigns SET draft_schema_json = ?, draft_page_json = ?,
    draft_revision = draft_revision + 1, updated_at = ? WHERE id = ?`)
    .run(version.schema_json, version.page_json, now(), CAMPAIGN_ID);
  return getCampaignDraft();
}

export function campaignAvailability(): { available: boolean; reason?: string } {
  const draft = getCampaignDraft();
  const time = Date.now();
  if (!draft.manuallyOpen) return { available: false, reason: draft.page.closedMessage };
  if (draft.opensAt && new Date(draft.opensAt).getTime() > time) return { available: false, reason: draft.page.closedMessage };
  if (draft.closesAt && new Date(draft.closesAt).getTime() <= time) return { available: false, reason: draft.page.closedMessage };
  return { available: true };
}

function nextRegistrationCode(): string {
  const year = new Date().getFullYear();
  for (let i = 0; i < 30; i++) {
    const code = `JHA-${year}-${crypto.randomInt(1000, 10000)}`;
    if (!db.prepare('SELECT id FROM submissions WHERE registration_code = ?').get(code)) return code;
  }
  throw new Error('Gagal membuat kode registrasi unik.');
}

export interface NewSubmissionFile {
  id: string;
  fieldId: string;
  storedName: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
}

export function insertSubmission(input: {
  versionId: string;
  identityValue: string;
  answers: Record<string, unknown>;
  files: NewSubmissionFile[];
}): SubmissionSummary {
  const id = crypto.randomUUID();
  const code = nextRegistrationCode();
  const createdAt = now();
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(`INSERT INTO submissions
      (id, registration_code, campaign_id, form_version_id, identity_value, answers_json, status, sheet_synced, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 'Pending', 0, ?)`)
      .run(id, code, CAMPAIGN_ID, input.versionId, input.identityValue, stringify(input.answers), createdAt);
    const stmt = db.prepare(`INSERT INTO submission_files
      (id, submission_id, field_id, stored_name, original_name, mime_type, size_bytes, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
    for (const file of input.files) stmt.run(file.id, id, file.fieldId, file.storedName, file.originalName, file.mimeType, file.sizeBytes, createdAt);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
  return getSubmission(id)!;
}

function submissionDto(row: any): SubmissionSummary {
  const files = db.prepare('SELECT * FROM submission_files WHERE submission_id = ?').all(row.id) as unknown as any[];
  return {
    id: row.id,
    registrationCode: row.registration_code,
    identityValue: row.identity_value,
    status: row.status,
    formVersionId: row.form_version_id,
    versionNumber: row.version_number,
    answers: parse(row.answers_json),
    files: Object.fromEntries(files.map((file) => [file.field_id, {
      id: file.id,
      originalName: file.original_name,
      url: `/api/admin/submissions/${row.id}/files/${file.field_id}`,
    }])),
    createdAt: row.created_at,
    sheetSynced: !!row.sheet_synced,
  };
}

export function getSubmission(id: string): SubmissionSummary | undefined {
  const row = db.prepare(`SELECT s.*, v.version_number FROM submissions s
    JOIN form_versions v ON v.id = s.form_version_id WHERE s.id = ?`).get(id) as any;
  return row ? submissionDto(row) : undefined;
}

export function listSubmissions(): SubmissionSummary[] {
  const rows = db.prepare(`SELECT s.*, v.version_number FROM submissions s
    JOIN form_versions v ON v.id = s.form_version_id ORDER BY s.created_at DESC`).all() as unknown as any[];
  return rows.map(submissionDto);
}

export function updateSubmissionStatus(id: string, status: RegistrationStatus): SubmissionSummary | undefined {
  db.prepare('UPDATE submissions SET status = ? WHERE id = ?').run(status, id);
  return getSubmission(id);
}

export function deleteSubmission(id: string): { storedNames: string[] } {
  const files = db.prepare('SELECT stored_name FROM submission_files WHERE submission_id = ?').all(id) as unknown as Array<{ stored_name: string }>;
  db.prepare('DELETE FROM submissions WHERE id = ?').run(id);
  return { storedNames: files.map((file) => file.stored_name) };
}

export function getSubmissionFile(submissionId: string, fieldId: string): any | undefined {
  return db.prepare('SELECT * FROM submission_files WHERE submission_id = ? AND field_id = ?').get(submissionId, fieldId) as any;
}

export function listUnsyncedSubmissions(): SubmissionSummary[] {
  const rows = db.prepare(`SELECT s.*, v.version_number FROM submissions s
    JOIN form_versions v ON v.id = s.form_version_id WHERE s.sheet_synced = 0 ORDER BY s.created_at ASC`).all() as unknown as any[];
  return rows.map(submissionDto);
}

export function markSubmissionSynced(id: string) {
  db.prepare('UPDATE submissions SET sheet_synced = 1 WHERE id = ?').run(id);
}

export function addCampaignAsset(input: { storedName: string; originalName: string; mimeType: string; sizeBytes: number }) {
  const id = crypto.randomUUID();
  db.prepare(`INSERT INTO campaign_assets
    (id, campaign_id, kind, stored_name, original_name, mime_type, size_bytes, created_at)
    VALUES (?, ?, 'banner', ?, ?, ?, ?, ?)`)
    .run(id, CAMPAIGN_ID, input.storedName, input.originalName, input.mimeType, input.sizeBytes, now());
  return { id, url: `/api/public/assets/${id}` };
}

export function getCampaignAsset(id: string): any | undefined {
  return db.prepare('SELECT * FROM campaign_assets WHERE id = ?').get(id) as any;
}

export function getSheetColumns(): Array<{ field_id: string; column_index: number; header_label: string }> {
  return db.prepare('SELECT field_id, column_index, header_label FROM sheet_columns WHERE campaign_id = ? ORDER BY column_index')
    .all(CAMPAIGN_ID) as unknown as Array<{ field_id: string; column_index: number; header_label: string }>;
}

export function ensureSheetColumn(fieldId: string, label: string): number {
  const existing = db.prepare('SELECT column_index FROM sheet_columns WHERE campaign_id = ? AND field_id = ?')
    .get(CAMPAIGN_ID, fieldId) as any;
  if (existing) return existing.column_index;
  const max = Number((db.prepare('SELECT COALESCE(MAX(column_index), -1) AS n FROM sheet_columns WHERE campaign_id = ?')
    .get(CAMPAIGN_ID) as any).n);
  const index = max + 1;
  db.prepare(`INSERT INTO sheet_columns (campaign_id, field_id, column_index, header_label, created_at)
    VALUES (?, ?, ?, ?, ?)`)
    .run(CAMPAIGN_ID, fieldId, index, label, now());
  return index;
}

export function getConfigMap(): Record<string, string> { return configMap(); }
export function setConfigValue(key: string, value: string) {
  db.prepare('INSERT INTO config (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value);
}

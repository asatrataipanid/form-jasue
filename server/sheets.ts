import crypto from 'crypto';
import {
  ensureSheetColumn,
  getSheetColumns,
  getVersion,
  listUnsyncedSubmissions,
  markSubmissionSynced,
} from './db';
import { DEFAULT_FIELD_IDS, displayAnswer, FormSchema, SubmissionSummary } from '../shared/form';

const SCOPE = 'https://www.googleapis.com/auth/spreadsheets';
const cfg = () => ({
  email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || '',
  key: (process.env.GOOGLE_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
  sheetId: process.env.GOOGLE_SHEET_ID || '',
  sheetName: process.env.GOOGLE_SHEET_NAME || 'Responses',
});

export function sheetsEnabled(): boolean {
  const c = cfg();
  return !!(c.email && c.key && c.sheetId);
}

let cachedToken: { value: string; exp: number } | null = null;
async function getAccessToken(): Promise<string> {
  if (cachedToken && cachedToken.exp > Date.now() + 60_000) return cachedToken.value;
  const c = cfg();
  const time = Math.floor(Date.now() / 1000);
  const b64 = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const unsigned = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({
    iss: c.email, scope: SCOPE, aud: 'https://oauth2.googleapis.com/token', iat: time, exp: time + 3600,
  })}`;
  const signature = crypto.sign('RSA-SHA256', Buffer.from(unsigned), c.key).toString('base64url');
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${unsigned}.${signature}`,
    }),
  });
  if (!response.ok) throw new Error(`Google token error ${response.status}: ${await response.text()}`);
  const json = await response.json() as { access_token: string; expires_in: number };
  cachedToken = { value: json.access_token, exp: Date.now() + json.expires_in * 1000 };
  return cachedToken.value;
}

async function sheetsFetch(pathAndQuery: string, init?: RequestInit) {
  const token = await getAccessToken();
  const response = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(cfg().sheetId)}${pathAndQuery}`,
    { ...init, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } }
  );
  if (!response.ok) throw new Error(`Sheets API ${response.status}: ${await response.text()}`);
  return response.json() as Promise<any>;
}

const range = (suffix: string) => encodeURIComponent(`'${cfg().sheetName.replace(/'/g, "''")}'!${suffix}`);
const columnName = (index: number) => {
  let value = index + 1;
  let result = '';
  while (value > 0) {
    value--;
    result = String.fromCharCode(65 + (value % 26)) + result;
    value = Math.floor(value / 26);
  }
  return result;
};

function seedLegacyCompatibleColumns() {
  ensureSheetColumn('$createdAt', 'Waktu Daftar (WIB)');
  ensureSheetColumn('$registrationCode', 'Kode Registrasi');
  ensureSheetColumn(DEFAULT_FIELD_IDS.fullName, 'Nama Lengkap');
  ensureSheetColumn(DEFAULT_FIELD_IDS.igUsername, 'Instagram');
  ensureSheetColumn(DEFAULT_FIELD_IDS.igFollowers, 'IG Followers');
  ensureSheetColumn(DEFAULT_FIELD_IDS.tiktokUsername, 'TikTok');
  ensureSheetColumn(DEFAULT_FIELD_IDS.tiktokFollowers, 'TikTok Followers');
  ensureSheetColumn('$rule:rule-min-followers', 'Total Followers');
  ensureSheetColumn('$status', 'Status');
  ensureSheetColumn(DEFAULT_FIELD_IDS.followProof, 'Link Bukti Follow');
  ensureSheetColumn('$proofOriginalName', 'Nama File Asli');
}

async function ensureHeaders(schema: FormSchema) {
  seedLegacyCompatibleColumns();
  for (const field of schema.fields.filter((field) => field.type !== 'content')) {
    ensureSheetColumn(field.id, field.label);
  }
  const columns = getSheetColumns();
  const headers = Array(Math.max(...columns.map((column) => column.column_index)) + 1).fill('');
  for (const column of columns) headers[column.column_index] = column.header_label;
  const last = columnName(headers.length - 1);
  await sheetsFetch(`/values/${range(`A1:${last}1`)}?valueInputOption=RAW`, {
    method: 'PUT',
    body: JSON.stringify({ values: [headers] }),
  });
}

function rowFor(submission: SubmissionSummary, schema: FormSchema): Array<string | number> {
  const columns = getSheetColumns();
  const row: Array<string | number> = Array(Math.max(...columns.map((column) => column.column_index)) + 1).fill('');
  const byId = new Map(columns.map((column) => [column.field_id, column.column_index]));
  const set = (id: string, value: string | number) => {
    const index = byId.get(id);
    if (index !== undefined) row[index] = value;
  };
  set('$createdAt', new Date(submission.createdAt).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }));
  set('$registrationCode', submission.registrationCode);
  set('$status', submission.status);
  const base = (process.env.APP_URL || '').replace(/\/$/, '');
  for (const field of schema.fields) {
    if (field.type === 'content') continue;
    if (field.type === 'file') {
      const file = submission.files[field.id];
      if (file) set(field.id, `${base}${file.url}`);
    } else {
      set(field.id, displayAnswer(field, submission.answers[field.id]));
    }
  }
  for (const rule of schema.rules) {
    const total = rule.fieldIds.reduce((sum, id) => sum + (Number(submission.answers[id]) || 0), 0);
    set(`$rule:${rule.id}`, total);
  }
  const firstFile = Object.values(submission.files)[0];
  if (firstFile) set('$proofOriginalName', firstFile.originalName);
  return row;
}

export interface SyncResult { synced: number; error?: string }
let running: Promise<SyncResult> | null = null;

export function syncPendingToSheet(): Promise<SyncResult> {
  if (!sheetsEnabled()) return Promise.resolve({ synced: 0, error: 'Google Sheets belum dikonfigurasi di .env.' });
  if (running) return running;
  running = (async () => {
    let synced = 0;
    try {
      for (const submission of listUnsyncedSubmissions()) {
        const version = getVersion(submission.formVersionId);
        if (!version) throw new Error(`Form version ${submission.formVersionId} tidak ditemukan.`);
        const schema = JSON.parse(version.schema_json) as FormSchema;
        await ensureHeaders(schema);
        const columns = getSheetColumns();
        const last = columnName(Math.max(...columns.map((column) => column.column_index)));
        await sheetsFetch(`/values/${range(`A:${last}`)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, {
          method: 'POST',
          body: JSON.stringify({ values: [rowFor(submission, schema)] }),
        });
        markSubmissionSynced(submission.id);
        synced++;
      }
      return { synced };
    } catch (error) {
      const message = (error as Error).message;
      console.error('[sheets] sync failed (will retry):', message);
      return { synced, error: message.slice(0, 300) };
    } finally {
      running = null;
    }
  })();
  return running;
}

import crypto from 'crypto';
import { RegistrationRow, listUnsynced, markSynced } from './db';

const SCOPE = 'https://www.googleapis.com/auth/spreadsheets';
const HEADER = [
  'Waktu Daftar (WIB)', 'Kode Registrasi', 'Nama Lengkap', 'Instagram', 'IG Followers',
  'TikTok', 'TikTok Followers', 'Total Followers', 'Status', 'Link Bukti Follow', 'Nama File Asli',
];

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
  const now = Math.floor(Date.now() / 1000);
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const unsigned = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({
    iss: c.email, scope: SCOPE, aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600,
  })}`;
  const signature = crypto.sign('RSA-SHA256', Buffer.from(unsigned), c.key).toString('base64url');

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${unsigned}.${signature}`,
    }),
  });
  if (!res.ok) throw new Error(`Google token error ${res.status}: ${await res.text()}`);
  const json = (await res.json()) as { access_token: string; expires_in: number };
  cachedToken = { value: json.access_token, exp: Date.now() + json.expires_in * 1000 };
  return json.access_token;
}

async function sheetsFetch(pathAndQuery: string, init?: RequestInit) {
  const c = cfg();
  const token = await getAccessToken();
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(c.sheetId)}${pathAndQuery}`,
    { ...init, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } }
  );
  if (!res.ok) throw new Error(`Sheets API ${res.status}: ${await res.text()}`);
  return res.json() as Promise<any>;
}

const range = (suffix: string) => encodeURIComponent(`'${cfg().sheetName.replace(/'/g, "''")}'!${suffix}`);

let headerChecked = false;
async function ensureHeader() {
  if (headerChecked) return;
  const data = await sheetsFetch(`/values/${range('A1:A1')}`);
  if (!data.values?.length) {
    await sheetsFetch(`/values/${range('A1')}?valueInputOption=RAW`, {
      method: 'PUT',
      body: JSON.stringify({ values: [HEADER] }),
    });
  }
  headerChecked = true;
}

function toSheetRow(r: RegistrationRow): (string | number)[] {
  const base = (process.env.APP_URL || '').replace(/\/$/, '');
  const wib = new Date(r.created_at).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' });
  return [
    wib, r.registration_code, r.full_name, r.ig_username, r.ig_followers,
    r.tiktok_username, r.tiktok_followers, r.total_followers, r.status,
    `${base}/api/admin/registrations/${r.id}/proof`, r.proof_original_name,
  ];
}

export interface SyncResult {
  synced: number;
  error?: string;
}

let running: Promise<SyncResult> | null = null;

/** Append all not-yet-synced rows. Safe to call repeatedly; calls are serialized. */
export function syncPendingToSheet(): Promise<SyncResult> {
  if (!sheetsEnabled()) return Promise.resolve({ synced: 0, error: 'Google Sheets belum dikonfigurasi di .env.' });
  if (running) return running;
  running = (async () => {
    let synced = 0;
    try {
      const pending = listUnsynced();
      if (!pending.length) return { synced };
      await ensureHeader();
      for (const row of pending) {
        // RAW => values are stored as plain text, so "=FORMULA()" input can't execute.
        await sheetsFetch(`/values/${range('A:K')}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, {
          method: 'POST',
          body: JSON.stringify({ values: [toSheetRow(row)] }),
        });
        markSynced(row.id);
        synced++;
      }
      return { synced };
    } catch (err) {
      const message = (err as Error).message;
      console.error('[sheets] sync failed (will retry):', message);
      return { synced, error: message.slice(0, 300) };
    } finally {
      running = null;
    }
  })();
  return running;
}

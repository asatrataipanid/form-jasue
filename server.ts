import 'dotenv/config';
import express from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import {
  UPLOAD_DIR,
  RegistrationRow,
  RegistrationStatus,
  deleteRegistration,
  getConfigMap,
  getRegistration,
  insertRegistration,
  listRegistrations,
  setConfigValue,
  updateStatus,
} from './server/db';
import {
  adminConfigured,
  checkPassword,
  clearSession,
  isAuthenticated,
  rateLimit,
  requireAdmin,
  setSession,
} from './server/auth';
import { sheetsEnabled, syncPendingToSheet } from './server/sheets';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isDev = process.env.NODE_ENV === 'development';

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
const MIN_FOLLOWERS = Number(process.env.MIN_FOLLOWERS) || 3000;
const STATUSES: RegistrationStatus[] = ['Approved', 'Reviewed', 'Pending'];

/** Detect image type from magic bytes — never trust the client-supplied mimetype/extension. */
function detectImage(buf: Buffer): { ext: 'png' | 'jpg' | 'webp'; mime: string } | null {
  if (buf.length > 12 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return { ext: 'png', mime: 'image/png' };
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff)
    return { ext: 'jpg', mime: 'image/jpeg' };
  if (buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP')
    return { ext: 'webp', mime: 'image/webp' };
  return null;
}

const MIME_BY_EXT: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' };

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1, fields: 20, fieldSize: 2 * 1024 },
});

function normalizeHandle(raw: string): string {
  const trimmed = raw
    .trim()
    .replace(/^https?:\/\/(www\.)?(instagram\.com|tiktok\.com)\//i, '')
    .replace(/\/$/, '')
    .replace(/[^\w.@]/g, '')
    .slice(0, 60);
  if (!trimmed) return '';
  return trimmed.startsWith('@') ? trimmed : `@${trimmed}`;
}

const clean = (v: unknown, max: number, fallback = '') =>
  (typeof v === 'string' ? v.trim().slice(0, max) : '') || fallback;

function toDto(r: RegistrationRow, includeProof: boolean) {
  return {
    id: r.id,
    registrationCode: r.registration_code,
    fullName: r.full_name,
    igUsername: r.ig_username,
    igFollowers: r.ig_followers,
    tiktokUsername: r.tiktok_username,
    tiktokFollowers: r.tiktok_followers,
    totalFollowers: r.total_followers,
    whatsapp: r.whatsapp,
    city: r.city,
    contentNiche: r.content_niche,
    followProofUrl: includeProof ? `/api/admin/registrations/${r.id}/proof` : '',
    followProofFileName: r.proof_original_name,
    status: r.status,
    sheetSynced: !!r.sheet_synced,
    createdAt: r.created_at,
  };
}

function readConfig() {
  const stored = getConfigMap();
  return {
    externalGFormUrl: stored.externalGFormUrl ?? '',
    officialIgHandle: stored.officialIgHandle ?? '@jaseu.id',
    officialWebsiteUrl: stored.officialWebsiteUrl ?? 'https://jaseu.co.id/',
    minFollowersRequirement: MIN_FOLLOWERS,
  };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // Hostinger sits behind a reverse proxy

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  app.use(express.json({ limit: '50kb' }));

  // ---------- Public ----------
  app.get('/api/config', (_req, res) => {
    res.json({ config: readConfig() });
  });

  app.post(
    '/api/registrations',
    rateLimit(10, 15 * 60 * 1000),
    (req, res, next) => {
      upload.single('followProof')(req, res, (err) => {
        if (!err) return next();
        if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
          res.status(413).json({ error: 'Ukuran screenshot maksimal 5 MB.' });
          return;
        }
        res.status(400).json({ error: 'Upload file tidak valid.' });
      });
    },
    async (req, res) => {
      const body = req.body || {};

      const fullName = clean(body.fullName, 100);
      if (fullName.length < 2) {
        res.status(400).json({ error: 'Nama lengkap wajib diisi minimal 2 karakter.' });
        return;
      }
      const ig = normalizeHandle(String(body.igUsername || ''));
      const tiktok = normalizeHandle(String(body.tiktokUsername || ''));
      if (!ig || ig === '@') {
        res.status(400).json({ error: 'Username Instagram wajib diisi.' });
        return;
      }
      if (!tiktok || tiktok === '@') {
        res.status(400).json({ error: 'Username TikTok wajib diisi.' });
        return;
      }

      const num = (v: unknown) => Math.min(1_000_000_000, Math.max(0, Math.floor(Number(v) || 0)));
      const igFollowers = num(body.igFollowers);
      const tiktokFollowers = num(body.tiktokFollowers);
      const totalFollowers = igFollowers + tiktokFollowers;
      if (totalFollowers < MIN_FOLLOWERS) {
        res.status(400).json({
          error: `Persyaratan minimal adalah ${MIN_FOLLOWERS.toLocaleString('id-ID')} total followers gabungan across IG & TikTok. Total saat ini: ${totalFollowers.toLocaleString('id-ID')}.`,
        });
        return;
      }

      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'Bukti screenshot follow Instagram JASEU wajib diunggah.' });
        return;
      }
      const type = detectImage(file.buffer);
      if (!type) {
        res.status(400).json({ error: 'File harus berupa gambar PNG, JPG, atau WEBP.' });
        return;
      }

      const storedName = `${crypto.randomUUID()}.${type.ext}`;
      fs.writeFileSync(path.join(UPLOAD_DIR, storedName), file.buffer, { mode: 0o600 });

      const originalName =
        path.basename(file.originalname || '').replace(/[^\w.\- ]/g, '_').slice(0, 100) ||
        `bukti_follow.${type.ext}`;

      let row: RegistrationRow;
      try {
        row = insertRegistration({
          full_name: fullName,
          ig_username: ig,
          ig_followers: igFollowers,
          tiktok_username: tiktok,
          tiktok_followers: tiktokFollowers,
          total_followers: totalFollowers,
          whatsapp: clean(body.whatsapp, 30, '-'),
          city: clean(body.city, 60, 'Indonesia'),
          content_niche: clean(body.contentNiche, 100, 'KOL & Affiliate'),
          proof_file: storedName,
          proof_original_name: originalName,
        });
      } catch (err) {
        fs.rmSync(path.join(UPLOAD_DIR, storedName), { force: true });
        console.error('[db] insert failed:', err);
        res.status(500).json({ error: 'Gagal menyimpan pendaftaran. Silakan coba lagi.' });
        return;
      }

      void syncPendingToSheet(); // fire-and-forget; failures are retried later
      res.status(201).json({ registration: toDto(row, false) });
    }
  );

  // ---------- Admin auth ----------
  app.post('/api/admin/login', rateLimit(10, 15 * 60 * 1000), (req, res) => {
    if (!adminConfigured()) {
      res.status(503).json({ error: 'ADMIN_PASSWORD belum diset di server.' });
      return;
    }
    if (!checkPassword(req.body?.password)) {
      res.status(401).json({ error: 'Password salah.' });
      return;
    }
    setSession(res);
    res.json({ ok: true });
  });

  app.post('/api/admin/logout', (_req, res) => {
    clearSession(res);
    res.json({ ok: true });
  });

  app.get('/api/admin/session', (req, res) => {
    res.json({ authenticated: isAuthenticated(req) });
  });

  // ---------- Admin (protected) ----------
  app.use('/api/admin', requireAdmin);

  app.get('/api/admin/registrations', (_req, res) => {
    res.json({
      registrations: listRegistrations().map((r) => toDto(r, true)),
      config: readConfig(),
      sheets: { enabled: sheetsEnabled() },
    });
  });

  app.get('/api/admin/registrations/:id/proof', (req, res) => {
    const row = getRegistration(req.params.id);
    const file = row && path.join(UPLOAD_DIR, path.basename(row.proof_file));
    if (!file || !fs.existsSync(file)) {
      res.status(404).json({ error: 'File tidak ditemukan.' });
      return;
    }
    res.setHeader('Content-Type', MIME_BY_EXT[path.extname(file).slice(1)] || 'application/octet-stream');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.sendFile(file);
  });

  app.patch('/api/admin/registrations/:id/status', (req, res) => {
    const { status } = req.body || {};
    if (!STATUSES.includes(status)) {
      res.status(400).json({ error: 'Status tidak valid.' });
      return;
    }
    const row = updateStatus(req.params.id, status);
    if (!row) {
      res.status(404).json({ error: 'Data pendaftar tidak ditemukan.' });
      return;
    }
    res.json({ registration: toDto(row, true) });
  });

  app.delete('/api/admin/registrations/:id', (req, res) => {
    const row = deleteRegistration(req.params.id);
    if (row) fs.rmSync(path.join(UPLOAD_DIR, path.basename(row.proof_file)), { force: true });
    res.json({ ok: true });
  });

  app.post('/api/admin/config', (req, res) => {
    const { externalGFormUrl, officialIgHandle } = req.body || {};
    if (typeof externalGFormUrl === 'string') {
      const url = externalGFormUrl.trim();
      if (url && !/^https?:\/\//i.test(url)) {
        res.status(400).json({ error: 'URL harus diawali http:// atau https://' });
        return;
      }
      setConfigValue('externalGFormUrl', url.slice(0, 500));
    }
    if (typeof officialIgHandle === 'string' && officialIgHandle.trim()) {
      setConfigValue('officialIgHandle', normalizeHandle(officialIgHandle) || '@jaseu.id');
    }
    res.json({ config: readConfig() });
  });

  app.post('/api/admin/sheets/sync', async (_req, res) => {
    if (!sheetsEnabled()) {
      res.status(400).json({ error: 'Google Sheets belum dikonfigurasi di .env.' });
      return;
    }
    await syncPendingToSheet();
    res.json({ registrations: listRegistrations().map((r) => toDto(r, true)) });
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  // ---------- Frontend ----------
  const distPath = path.resolve(__dirname, 'dist');
  if (isDev) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: 'spa' });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    console.warn('dist/ not found — run `npm run build` first.');
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`JASEU HAIRGLOW AFFAIR running on port ${PORT} (${isDev ? 'dev' : 'production'})`);
    console.log(`Google Sheets sync: ${sheetsEnabled() ? 'enabled' : 'disabled (missing env)'}`);
    if (!adminConfigured()) console.warn('WARNING: ADMIN_PASSWORD not set — admin panel is locked.');
    void syncPendingToSheet();
  });
}

startServer();

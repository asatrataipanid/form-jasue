import 'dotenv/config';
import express from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { ZipFile } from 'yazl';
import { fileURLToPath } from 'url';
import {
  ASSET_DIR,
  UPLOAD_DIR,
  addCampaignAsset,
  deleteSubmission,
  getCampaignAsset,
  getCampaignDraft,
  getPublishedVersion,
  getSubmission,
  getSubmissionFile,
  getVersion,
  insertSubmission,
  listSubmissions,
  listVersions,
  publishDraft,
  restoreVersionToDraft,
  saveCampaignDraft,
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
import {
  CampaignDraft,
  FormSchema,
  PageConfig,
  displayAnswer,
  normalizePageConfig,
  validateAnswers,
  validateSchema,
} from './shared/form';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isDev = process.env.NODE_ENV === 'development';
const SESSION_SECRET = process.env.SESSION_SECRET || 'development-only-form-token-secret';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 10, fields: 150, fieldSize: 200 * 1024 },
});
const bannerUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024, files: 1 } });

function detectFile(buffer: Buffer): { ext: string; mime: string; category: 'image' | 'pdf' } | null {
  if (buffer.length > 12 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return { ext: 'png', mime: 'image/png', category: 'image' };
  if (buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff)
    return { ext: 'jpg', mime: 'image/jpeg', category: 'image' };
  if (buffer.length > 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP')
    return { ext: 'webp', mime: 'image/webp', category: 'image' };
  if (buffer.length > 5 && buffer.toString('ascii', 0, 5) === '%PDF-')
    return { ext: 'pdf', mime: 'application/pdf', category: 'pdf' };
  return null;
}

function signSubmissionToken(versionId: string): string {
  const expires = Date.now() + 24 * 60 * 60 * 1000;
  const payload = `${versionId}.${expires}`;
  const signature = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return Buffer.from(`${payload}.${signature}`).toString('base64url');
}

function verifySubmissionToken(token: unknown, versionId: string): boolean {
  if (typeof token !== 'string') return false;
  try {
    const decoded = Buffer.from(token, 'base64url').toString('utf8');
    const [tokenVersion, expires, signature] = decoded.split('.');
    if (tokenVersion !== versionId || Number(expires) <= Date.now() || !signature) return false;
    const expected = crypto.createHmac('sha256', SESSION_SECRET).update(`${tokenVersion}.${expires}`).digest('base64url');
    return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  } catch {
    return false;
  }
}

function safeName(value: string, fallback: string) {
  return path.basename(value || '').replace(/[^\w.\- ]/g, '_').slice(0, 120) || fallback;
}

function validatePage(page: PageConfig): string[] {
  const errors: string[] = [];
  if (!page.title?.trim()) errors.push('Judul campaign wajib diisi.');
  if (!page.submitLabel?.trim()) errors.push('Teks tombol submit wajib diisi.');
  if (!page.successTitle?.trim()) errors.push('Judul sukses wajib diisi.');
  if (page.bannerUrl && !page.bannerAlt?.trim()) errors.push('Alt text banner wajib diisi.');
  if (page.focalX < 0 || page.focalX > 100 || page.focalY < 0 || page.focalY > 100) errors.push('Focal point banner tidak valid.');
  if (!Array.isArray(page.socialMedia)) errors.push('Konfigurasi social media tidak valid.');
  if ((page.socialMedia || []).length > 20) errors.push('Maksimal 20 akun social media.');
  const socialIds = new Set<string>();
  for (const social of page.socialMedia || []) {
    if (!social.id || socialIds.has(social.id)) errors.push('ID social media tidak valid atau duplikat.');
    socialIds.add(social.id);
    if (!social.name?.trim()) errors.push('Nama social media wajib diisi.');
    if (!social.username?.trim()) errors.push(`Username ${social.name || 'social media'} wajib diisi.`);
    try {
      const url = new URL(social.url);
      if (!['http:', 'https:'].includes(url.protocol)) throw new Error('invalid protocol');
    } catch {
      errors.push(`Link ${social.name || 'social media'} tidak valid.`);
    }
  }
  return errors;
}

function versionPayload(version: ReturnType<typeof getPublishedVersion>) {
  return {
    id: version.id,
    versionNumber: version.version_number,
    schema: JSON.parse(version.schema_json) as FormSchema,
    page: normalizePageConfig(JSON.parse(version.page_json)),
    publishedAt: version.published_at,
  };
}

function csvCell(value: unknown, allowFormula = false): string {
  let text = String(value ?? '');
  if (!allowFormula && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function archiveName(value: string, fallback: string): string {
  return safeName(value, fallback).replace(/\s+/g, '_');
}

function localFileLink(relativePath: string, label: string): string {
  const escapeFormula = (value: string) => value.replace(/"/g, '""');
  return `=HYPERLINK("${escapeFormula(relativePath)}","${escapeFormula(label)}")`;
}

export async function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  app.use(express.json({ limit: '500kb' }));

  app.get('/api/form', (_req, res) => {
    const version = getPublishedVersion();
    const payload = versionPayload(version);
    res.json({
      campaignId: version.campaign_id,
      versionId: version.id,
      versionNumber: version.version_number,
      schema: payload.schema,
      page: payload.page,
      available: true,
      submissionToken: signSubmissionToken(version.id),
    });
  });

  app.get('/api/public/assets/:id', (req, res) => {
    const asset = getCampaignAsset(req.params.id);
    const file = asset && path.join(ASSET_DIR, path.basename(asset.stored_name));
    if (!file || !fs.existsSync(file)) return res.status(404).json({ error: 'Asset tidak ditemukan.' });
    res.setHeader('Content-Type', asset.mime_type);
    res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
    res.sendFile(file);
  });

  app.post('/api/submissions', rateLimit(10, 15 * 60 * 1000), (req, res, next) => {
    upload.any()(req, res, (error) => {
      if (!error) return next();
      if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'Ukuran file maksimal 10 MB.' });
      return res.status(400).json({ error: 'Upload tidak valid.' });
    });
  }, async (req, res) => {
    const versionId = String(req.body?.versionId || '');
    if (!verifySubmissionToken(req.body?.submissionToken, versionId)) return res.status(400).json({ error: 'Sesi form tidak valid atau sudah kedaluwarsa. Muat ulang halaman.' });
    const version = getVersion(versionId);
    if (!version) return res.status(400).json({ error: 'Versi form tidak ditemukan.' });
    const schema = JSON.parse(version.schema_json) as FormSchema;
    let rawAnswers: Record<string, unknown>;
    try { rawAnswers = JSON.parse(String(req.body?.answers || '{}')); }
    catch { return res.status(400).json({ error: 'Jawaban form tidak valid.' }); }
    const files = (req.files || []) as Express.Multer.File[];
    const fieldFiles = new Map<string, Express.Multer.File>();
    for (const file of files) {
      const match = /^file:(.+)$/.exec(file.fieldname);
      if (!match || fieldFiles.has(match[1])) return res.status(400).json({ error: 'Field file tidak valid atau duplikat.' });
      fieldFiles.set(match[1], file);
    }
    const { answers, errors } = validateAnswers(schema, rawAnswers, new Set(fieldFiles.keys()));
    const prepared: Array<{ id: string; fieldId: string; storedName: string; originalName: string; mimeType: string; sizeBytes: number; buffer: Buffer }> = [];
    for (const [fieldId, file] of fieldFiles) {
      const field = schema.fields.find((item) => item.id === fieldId && item.type === 'file' && !item.archived);
      if (!field) { errors[fieldId] = 'Field upload tidak dikenal.'; continue; }
      const detected = detectFile(file.buffer);
      if (!detected) { errors[fieldId] = `${field.label} harus berupa PNG, JPG, WEBP, atau PDF.`; continue; }
      const allowed = field.validation?.allowedFileTypes || ['image'];
      if (!allowed.includes(detected.category)) { errors[fieldId] = `Tipe file ${field.label} tidak diizinkan.`; continue; }
      const maxBytes = Math.min(10, field.validation?.maxFileMb || 10) * 1024 * 1024;
      if (file.size > maxBytes) { errors[fieldId] = `${field.label} maksimal ${maxBytes / 1024 / 1024} MB.`; continue; }
      const id = crypto.randomUUID();
      prepared.push({ id, fieldId, storedName: `${id}.${detected.ext}`, originalName: safeName(file.originalname, `upload.${detected.ext}`), mimeType: detected.mime, sizeBytes: file.size, buffer: file.buffer });
    }
    if (Object.keys(errors).length) return res.status(400).json({ error: Object.values(errors)[0], errors });
    const identity = String(answers[schema.identityFieldId] || '').trim();
    const written: string[] = [];
    try {
      for (const file of prepared) {
        fs.writeFileSync(path.join(UPLOAD_DIR, file.storedName), file.buffer, { mode: 0o600 });
        written.push(file.storedName);
      }
      const submission = insertSubmission({
        versionId,
        identityValue: identity,
        answers,
        files: prepared.map(({ buffer: _buffer, ...file }) => file),
      });
      res.status(201).json({ submission });
    } catch (error) {
      for (const name of written) fs.rmSync(path.join(UPLOAD_DIR, name), { force: true });
      console.error('[submission] insert failed:', error);
      res.status(500).json({ error: 'Gagal menyimpan pendaftaran. Silakan coba lagi.' });
    }
  });

  app.post('/api/admin/login', rateLimit(10, 15 * 60 * 1000), (req, res) => {
    if (!adminConfigured()) return res.status(503).json({ error: 'ADMIN_PASSWORD belum diset di server.' });
    if (!checkPassword(req.body?.password)) return res.status(401).json({ error: 'Password salah.' });
    setSession(res);
    res.json({ ok: true });
  });
  app.post('/api/admin/logout', (_req, res) => { clearSession(res); res.json({ ok: true }); });
  app.get('/api/admin/session', (req, res) => res.json({ authenticated: isAuthenticated(req) }));
  app.use('/api/admin', requireAdmin);

  app.get('/api/admin/campaign', (_req, res) => {
    res.json({ draft: getCampaignDraft(), versions: listVersions().map(versionPayload) });
  });

  app.put('/api/admin/campaign/draft', (req, res) => {
    const input = req.body as Partial<CampaignDraft>;
    if (!input.schema || !input.page) return res.status(400).json({ error: 'Draft tidak lengkap.' });
    const page = normalizePageConfig(input.page);
    const errors = [...validateSchema(input.schema), ...validatePage(page)];
    if (errors.length) return res.status(400).json({ error: errors[0], errors });
    try {
      const draft = saveCampaignDraft({
        schema: input.schema,
        page,
      }, Number(req.body.revision));
      res.json({ draft });
    } catch (error) {
      if ((error as Error).message === 'DRAFT_CONFLICT') return res.status(409).json({ error: 'Draft berubah di sesi lain. Muat ulang halaman.' });
      throw error;
    }
  });

  app.post('/api/admin/campaign/publish', (_req, res) => {
    const draft = getCampaignDraft();
    const errors = [...validateSchema(draft.schema), ...validatePage(draft.page)];
    if (errors.length) return res.status(400).json({ error: errors[0], errors });
    res.status(201).json({ version: versionPayload(publishDraft()) });
  });

  app.post('/api/admin/campaign/versions/:id/restore-to-draft', (req, res) => {
    const draft = restoreVersionToDraft(req.params.id);
    if (!draft) return res.status(404).json({ error: 'Versi tidak ditemukan.' });
    res.json({ draft });
  });

  app.post('/api/admin/assets/banner', (req, res, next) => {
    bannerUpload.single('banner')(req, res, (error) => {
      if (!error) return next();
      if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'Banner maksimal 10 MB.' });
      return res.status(400).json({ error: 'Upload banner tidak valid.' });
    });
  }, (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'Pilih gambar banner.' });
    const detected = detectFile(req.file.buffer);
    if (!detected || detected.category !== 'image') return res.status(400).json({ error: 'Banner harus berupa PNG, JPG, atau WEBP.' });
    const storedName = `${crypto.randomUUID()}.${detected.ext}`;
    fs.writeFileSync(path.join(ASSET_DIR, storedName), req.file.buffer, { mode: 0o600 });
    const asset = addCampaignAsset({ storedName, originalName: safeName(req.file.originalname, storedName), mimeType: detected.mime, sizeBytes: req.file.size });
    res.status(201).json({ asset });
  });

  app.get('/api/admin/submissions', (_req, res) => {
    res.json({ submissions: listSubmissions(), versions: listVersions().map(versionPayload), draft: getCampaignDraft() });
  });

  app.get('/api/admin/submissions/export.zip', (_req, res) => {
    const submissions = listSubmissions();
    const versions = new Map(listVersions().map((version) => [version.id, version]));
    const fieldMap = new Map<string, string>();
    for (const version of versions.values()) {
      const schema = JSON.parse(version.schema_json) as FormSchema;
      for (const field of schema.fields) if (field.type !== 'content') fieldMap.set(field.id, field.label);
    }
    const fieldIds = [...fieldMap.keys()];
    const archiveFiles: Array<{ source: string; destination: string }> = [];
    const headers = ['Kode Registrasi', 'Waktu Daftar', 'Nama/Identitas', 'Versi', ...fieldIds.map((id) => fieldMap.get(id)!)];
    const rows = submissions.map((submission) => {
      const version = versions.get(submission.formVersionId)!;
      const schema = JSON.parse(version.schema_json) as FormSchema;
      const fields = new Map(schema.fields.map((field) => [field.id, field]));
      return [submission.registrationCode, submission.createdAt, submission.identityValue, submission.versionNumber,
        ...fieldIds.map((id) => {
          const uploaded = submission.files[id];
          if (uploaded) {
            const fileRow = getSubmissionFile(submission.id, id);
            const source = fileRow && path.join(UPLOAD_DIR, path.basename(fileRow.stored_name));
            if (!source || !fs.existsSync(source)) return 'File tidak ditemukan';
            const fieldLabel = fields.get(id)?.label || fieldMap.get(id) || id;
            const destination = path.posix.join(
              'bukti',
              archiveName(submission.registrationCode, submission.id),
              `${archiveName(fieldLabel, id)}_${archiveName(id, 'file')}_${archiveName(fileRow.original_name, uploaded.originalName)}`,
            );
            archiveFiles.push({ source, destination });
            return localFileLink(destination, uploaded.originalName);
          }
          const field = fields.get(id);
          return field ? displayAnswer(field, submission.answers[id]) : '';
        })];
    });
    const csvRows = [headers.map((cell) => csvCell(cell)), ...rows.map((row) => row.map((cell) => csvCell(cell, String(cell).startsWith('=HYPERLINK('))))];
    const csv = '\uFEFF' + csvRows.map((row) => row.join(',')).join('\n');
    const date = new Date().toISOString().slice(0, 10);
    const archive = new ZipFile();
    archive.outputStream.on('error', (error) => {
      console.error('[export] archive failed:', error);
      if (!res.headersSent) res.status(500).json({ error: 'Gagal membuat arsip unduhan.' });
      else res.destroy(error);
    });
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="JASEU_Responses_${date}.zip"`);
    archive.outputStream.pipe(res);
    archive.addBuffer(Buffer.from(csv), `JASEU_Responses_${date}.csv`);
    archive.addBuffer(Buffer.from('Ekstrak seluruh isi ZIP terlebih dahulu, lalu buka file CSV dari folder hasil ekstrak agar link bukti dapat dibuka.\n'), 'PETUNJUK.txt');
    for (const file of archiveFiles) archive.addFile(file.source, file.destination);
    archive.end();
  });

  app.get('/api/admin/submissions/:id/files/:fieldId', (req, res) => {
    const fileRow = getSubmissionFile(req.params.id, req.params.fieldId);
    const file = fileRow && path.join(UPLOAD_DIR, path.basename(fileRow.stored_name));
    if (!file || !fs.existsSync(file)) return res.status(404).json({ error: 'File tidak ditemukan.' });
    res.setHeader('Content-Type', fileRow.mime_type);
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.sendFile(file);
  });

  app.delete('/api/admin/submissions/:id', (req, res) => {
    if (!getSubmission(req.params.id)) return res.status(404).json({ error: 'Respons tidak ditemukan.' });
    const deleted = deleteSubmission(req.params.id);
    for (const name of deleted.storedNames) fs.rmSync(path.join(UPLOAD_DIR, path.basename(name)), { force: true });
    res.json({ ok: true });
  });

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

  const distPath = path.resolve(__dirname, 'dist');
  if (isDev) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: 'spa' });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => res.sendFile(path.join(distPath, 'index.html')));
  }
  return app;
}

async function startServer() {
  const app = await createApp();
  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`JASEU HAIRGLOW AFFAIR running on port ${port} (${isDev ? 'dev' : 'production'})`);
    if (!adminConfigured()) console.warn('WARNING: ADMIN_PASSWORD not set — admin panel is locked.');
  });
}

if (process.env.NODE_ENV !== 'test') void startServer();

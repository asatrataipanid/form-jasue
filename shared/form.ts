export type FieldType =
  | 'short_text'
  | 'long_text'
  | 'number'
  | 'email'
  | 'phone'
  | 'url'
  | 'date'
  | 'select'
  | 'radio'
  | 'checkbox_group'
  | 'file'
  | 'content';

export interface FieldOption {
  id: string;
  label: string;
}

export interface FormField {
  id: string;
  key: string;
  type: FieldType;
  label: string;
  helpText?: string;
  placeholder?: string;
  required?: boolean;
  archived?: boolean;
  options?: FieldOption[];
  validation?: {
    minLength?: number;
    maxLength?: number;
    min?: number;
    max?: number;
    allowedFileTypes?: Array<'image' | 'pdf'>;
    maxFileMb?: number;
  };
  content?: string;
}

export interface SumMinimumRule {
  id: string;
  type: 'sum_min';
  fieldIds: string[];
  minimum: number;
  label: string;
  failureMessage: string;
  presentation: 'none' | 'progress';
}

export interface FormSchema {
  fields: FormField[];
  identityFieldId: string;
  summaryFieldIds: string[];
  rules: SumMinimumRule[];
}

export interface SocialMediaConfig {
  id: string;
  name: string;
  username: string;
  url: string;
}

export interface PageConfig {
  bannerUrl: string;
  bannerAlt: string;
  focalX: number;
  focalY: number;
  eyebrow: string;
  title: string;
  description: string;
  socialMedia: SocialMediaConfig[];
  submitLabel: string;
  consentText: string;
  successTitle: string;
  successMessage: string;
  closedMessage: string;
}

export interface CampaignDraft {
  schema: FormSchema;
  page: PageConfig;
  revision: number;
}

export interface PublicFormPayload {
  campaignId: string;
  versionId: string;
  versionNumber: number;
  schema: FormSchema;
  page: PageConfig;
  available: boolean;
  unavailableReason?: string;
  submissionToken: string;
}

export interface SubmissionSummary {
  id: string;
  registrationCode: string;
  identityValue: string;
  formVersionId: string;
  versionNumber: number;
  answers: Record<string, unknown>;
  files: Record<string, { id: string; originalName: string; url: string }>;
  createdAt: string;
}

export const DEFAULT_FIELD_IDS = {
  fullName: 'field-full-name',
  igUsername: 'field-ig-username',
  igFollowers: 'field-ig-followers',
  tiktokUsername: 'field-tiktok-username',
  tiktokFollowers: 'field-tiktok-followers',
  followProof: 'field-follow-proof',
} as const;

export const DEFAULT_SCHEMA: FormSchema = {
  identityFieldId: DEFAULT_FIELD_IDS.fullName,
  summaryFieldIds: [
    DEFAULT_FIELD_IDS.igUsername,
    DEFAULT_FIELD_IDS.igFollowers,
    DEFAULT_FIELD_IDS.tiktokUsername,
    DEFAULT_FIELD_IDS.tiktokFollowers,
  ],
  fields: [
    {
      id: DEFAULT_FIELD_IDS.fullName,
      key: 'full_name',
      type: 'short_text',
      label: 'Nama Lengkap',
      placeholder: 'Masukkan nama lengkap Anda',
      required: true,
      validation: { minLength: 2, maxLength: 100 },
    },
    {
      id: DEFAULT_FIELD_IDS.igUsername,
      key: 'ig_username',
      type: 'short_text',
      label: 'Username Instagram',
      placeholder: '@username_ig',
      required: true,
      validation: { maxLength: 60 },
    },
    {
      id: DEFAULT_FIELD_IDS.igFollowers,
      key: 'ig_followers',
      type: 'number',
      label: 'Followers Instagram',
      placeholder: 'Contoh: 3500',
      required: true,
      validation: { min: 0, max: 1_000_000_000 },
    },
    {
      id: DEFAULT_FIELD_IDS.tiktokUsername,
      key: 'tiktok_username',
      type: 'short_text',
      label: 'Username TikTok',
      placeholder: '@username_tiktok',
      required: true,
      validation: { maxLength: 60 },
    },
    {
      id: DEFAULT_FIELD_IDS.tiktokFollowers,
      key: 'tiktok_followers',
      type: 'number',
      label: 'Followers TikTok',
      placeholder: 'Contoh: 2500',
      required: true,
      validation: { min: 0, max: 1_000_000_000 },
    },
    {
      id: DEFAULT_FIELD_IDS.followProof,
      key: 'follow_proof',
      type: 'file',
      label: 'Bukti Follow Instagram JASEU',
      helpText: 'Unggah screenshot bukti sudah follow akun Instagram resmi JASEU.',
      required: true,
      validation: { allowedFileTypes: ['image'], maxFileMb: 5 },
    },
  ],
  rules: [
    {
      id: 'rule-min-followers',
      type: 'sum_min',
      fieldIds: [DEFAULT_FIELD_IDS.igFollowers, DEFAULT_FIELD_IDS.tiktokFollowers],
      minimum: 3000,
      label: 'Total Followers (Instagram + TikTok)',
      failureMessage: 'Persyaratan minimal adalah 3.000 followers gabungan Instagram dan TikTok.',
      presentation: 'progress',
    },
  ],
};

export const DEFAULT_PAGE: PageConfig = {
  bannerUrl: '/assets/aistudio/IMG_6249_b4901792.JPEG',
  bannerAlt: 'JASEU Hairglow Affair',
  focalX: 50,
  focalY: 50,
  eyebrow: 'FORM PENDAFTARAN KOL & AFFILIATE',
  title: 'JASEU HAIRGLOW AFFAIR',
  description:
    'Lengkapi formulir pendaftaran di bawah ini. Persyaratan wajib memiliki minimal 3.000 followers gabungan Instagram dan TikTok serta melampirkan bukti follow Instagram JASEU.',
  socialMedia: [
    {
      id: 'instagram',
      name: 'Instagram',
      username: '@jaseu.id',
      url: 'https://instagram.com/jaseu.id',
    },
  ],
  submitLabel: 'Kirim Pendaftaran JASEU HAIRGLOW AFFAIR',
  consentText:
    'Saya memastikan data yang diisi benar dan bersedia mengikuti ketentuan campaign JASEU.',
  successTitle: 'Pendaftaran Berhasil Terkirim!',
  successMessage: 'Data pendaftaran Anda telah kami terima.',
  closedMessage: 'Pendaftaran saat ini sedang ditutup.',
};

export function normalizePageConfig(input: unknown): PageConfig {
  const page = input && typeof input === 'object' ? input as Record<string, unknown> : {};
  const hasConfiguredSocialMedia = Array.isArray(page.socialMedia);
  const configuredSocialMedia = hasConfiguredSocialMedia
    ? (page.socialMedia as unknown[]).map((item, index) => {
        const social = item && typeof item === 'object' ? item as Record<string, unknown> : {};
        return {
          id: String(social.id || `social-${index + 1}`),
          name: String(social.name || ''),
          username: String(social.username || ''),
          url: String(social.url || ''),
        };
      })
    : [];
  const legacyHandle = typeof page.officialIgHandle === 'string' ? page.officialIgHandle : '';
  const legacyUrl = typeof page.officialIgUrl === 'string' ? page.officialIgUrl : '';
  const socialMedia = hasConfiguredSocialMedia
    ? configuredSocialMedia
    : legacyHandle || legacyUrl
      ? [{ id: 'instagram', name: 'Instagram', username: legacyHandle, url: legacyUrl }]
      : structuredClone(DEFAULT_PAGE.socialMedia);
  const normalized = { ...DEFAULT_PAGE, ...page, socialMedia } as PageConfig & Record<string, unknown>;
  delete normalized.officialIgHandle;
  delete normalized.officialIgUrl;
  return normalized;
}

const textTypes: FieldType[] = ['short_text', 'long_text', 'email', 'phone', 'url', 'date'];
const choiceTypes: FieldType[] = ['select', 'radio', 'checkbox_group'];

export function validateSchema(schema: FormSchema): string[] {
  const errors: string[] = [];
  if (!schema || !Array.isArray(schema.fields)) return ['Schema field tidak valid.'];
  if (schema.fields.length > 100) errors.push('Maksimal 100 field.');
  const ids = new Set<string>();
  for (const field of schema.fields) {
    if (!field.id || ids.has(field.id)) errors.push(`ID field duplikat atau kosong: ${field.id || '-'}`);
    ids.add(field.id);
    if (!field.label?.trim()) errors.push(`Label field ${field.id} wajib diisi.`);
    if (field.label?.length > 150) errors.push(`Label ${field.label} terlalu panjang.`);
    if (choiceTypes.includes(field.type) && (!field.options || field.options.length === 0)) {
      errors.push(`${field.label} wajib memiliki pilihan.`);
    }
    if ((field.options?.length || 0) > 100) errors.push(`${field.label} memiliki terlalu banyak pilihan.`);
  }
  const identity = schema.fields.find((f) => f.id === schema.identityFieldId && !f.archived);
  if (!identity || !['short_text', 'email', 'phone'].includes(identity.type) || !identity.required) {
    errors.push('Identity field harus merupakan field teks aktif dan wajib.');
  }
  if (schema.summaryFieldIds.length > 5) errors.push('Maksimal lima summary field.');
  for (const id of schema.summaryFieldIds) if (!ids.has(id)) errors.push(`Summary field ${id} tidak ditemukan.`);
  for (const rule of schema.rules || []) {
    if (!rule.fieldIds?.length || rule.minimum < 0) errors.push(`Rule ${rule.label || rule.id} tidak valid.`);
    for (const id of rule.fieldIds) {
      const field = schema.fields.find((f) => f.id === id);
      if (!field || field.type !== 'number') errors.push(`Rule ${rule.label} harus merujuk field angka.`);
    }
  }
  return errors;
}

export function validateAnswers(
  schema: FormSchema,
  rawAnswers: Record<string, unknown>,
  suppliedFileFieldIds: Set<string> = new Set()
): { answers: Record<string, unknown>; errors: Record<string, string> } {
  const answers: Record<string, unknown> = {};
  const errors: Record<string, string> = {};
  for (const field of schema.fields.filter((f) => !f.archived && f.type !== 'content')) {
    const raw = rawAnswers[field.id];
    if (field.type === 'file') {
      if (field.required && !suppliedFileFieldIds.has(field.id)) errors[field.id] = `${field.label} wajib diunggah.`;
      continue;
    }
    if (field.type === 'checkbox_group') {
      const value = Array.isArray(raw) ? raw.map(String) : [];
      if (field.required && value.length === 0) errors[field.id] = `${field.label} wajib dipilih.`;
      const allowed = new Set((field.options || []).map((o) => o.id));
      if (value.some((v) => !allowed.has(v))) errors[field.id] = `Pilihan ${field.label} tidak valid.`;
      answers[field.id] = value;
      continue;
    }
    if (field.type === 'number') {
      if ((raw === '' || raw === null || raw === undefined) && field.required) {
        errors[field.id] = `${field.label} wajib diisi.`;
        continue;
      }
      if (raw === '' || raw === null || raw === undefined) continue;
      const value = Number(raw);
      if (!Number.isFinite(value)) errors[field.id] = `${field.label} harus berupa angka.`;
      else if (field.validation?.min !== undefined && value < field.validation.min) errors[field.id] = `${field.label} minimal ${field.validation.min}.`;
      else if (field.validation?.max !== undefined && value > field.validation.max) errors[field.id] = `${field.label} maksimal ${field.validation.max}.`;
      else answers[field.id] = value;
      continue;
    }
    const value = raw === null || raw === undefined ? '' : String(raw).trim();
    if (field.required && !value) errors[field.id] = `${field.label} wajib diisi.`;
    if (!value) continue;
    if (field.validation?.minLength !== undefined && value.length < field.validation.minLength) errors[field.id] = `${field.label} minimal ${field.validation.minLength} karakter.`;
    if (field.validation?.maxLength !== undefined && value.length > field.validation.maxLength) errors[field.id] = `${field.label} maksimal ${field.validation.maxLength} karakter.`;
    if (field.type === 'email' && !/^\S+@\S+\.\S+$/.test(value)) errors[field.id] = 'Format email tidak valid.';
    if (field.type === 'url') {
      try { new URL(value); } catch { errors[field.id] = 'Format URL tidak valid.'; }
    }
    if (choiceTypes.includes(field.type)) {
      const allowed = new Set((field.options || []).map((o) => o.id));
      if (!allowed.has(value)) errors[field.id] = `Pilihan ${field.label} tidak valid.`;
    }
    answers[field.id] = value;
  }
  for (const rule of schema.rules || []) {
    const total = rule.fieldIds.reduce((sum, id) => sum + (Number(answers[id]) || 0), 0);
    if (total < rule.minimum) errors[`rule:${rule.id}`] = rule.failureMessage;
  }
  return { answers, errors };
}

export function displayAnswer(field: FormField, value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  const options = new Map((field.options || []).map((o) => [o.id, o.label]));
  if (Array.isArray(value)) return value.map((v) => options.get(String(v)) || String(v)).join(', ');
  if (choiceTypes.includes(field.type)) return options.get(String(value)) || String(value);
  if (field.type === 'number') return Number(value).toLocaleString('id-ID');
  return String(value);
}

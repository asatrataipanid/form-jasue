import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, CalendarDays, ClipboardList, Copy, Database, Eye, FileText, GripVertical, History, Image, LogOut, Plus, Save, Send, Settings2, Trash2 } from 'lucide-react';
import { CampaignDraft, FieldType, FormField, FormSchema, PageConfig, SubmissionSummary } from '../types';
import { SubmissionsSection } from './SubmissionsSection';

interface VersionInfo { id: string; versionNumber: number; schema: FormSchema; page: PageConfig; publishedAt: string }
type Tab = 'responses' | 'configuration' | 'integrations' | 'settings';

export function AdminPanel({ onLogout, onPublic }: { onLogout: () => void; onPublic: () => void }) {
  const [tab, setTab] = useState<Tab>('responses');
  const [draft, setDraft] = useState<CampaignDraft | null>(null);
  const [versions, setVersions] = useState<VersionInfo[]>([]);
  const [submissions, setSubmissions] = useState<SubmissionSummary[]>([]);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState('');
  const [showPreview, setShowPreview] = useState(false);

  const load = async () => {
    const [campaignRes, submissionsRes] = await Promise.all([fetch('/api/admin/campaign'), fetch('/api/admin/submissions')]);
    if (campaignRes.status === 401 || submissionsRes.status === 401) return onLogout();
    const campaign = await campaignRes.json();
    const responseData = await submissionsRes.json();
    setDraft(campaign.draft);
    setVersions(campaign.versions);
    setSubmissions(responseData.submissions || []);
    setDirty(false);
  };
  useEffect(() => { void load(); }, []);
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => { if (dirty) { event.preventDefault(); event.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const updateDraft = (next: CampaignDraft) => { setDraft(next); setDirty(true); setMessage(''); };
  const save = async (): Promise<CampaignDraft | null> => {
    if (!draft) return null;
    const response = await fetch('/api/admin/campaign/draft', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(draft) });
    const data = await response.json();
    if (!response.ok) { setMessage(data.error || 'Gagal menyimpan draft.'); return null; }
    setDraft(data.draft); setDirty(false); setMessage('Draft tersimpan.'); return data.draft;
  };
  const publish = async () => {
    const saved = dirty ? await save() : draft;
    if (!saved) return;
    const response = await fetch('/api/admin/campaign/publish', { method: 'POST' });
    const data = await response.json();
    if (!response.ok) return setMessage(data.error || 'Publikasi gagal.');
    setMessage(`Form v${data.version.versionNumber} berhasil dipublikasikan.`);
    await load();
  };
  const restoreVersion = async (id: string) => {
    const response = await fetch(`/api/admin/campaign/versions/${id}/restore-to-draft`, { method: 'POST' });
    const data = await response.json();
    if (response.ok) {
      setDraft(data.draft);
      setDirty(true);
      setMessage('Versi lama disalin ke draft. Periksa isinya lalu publikasikan kembali.');
      setTab('configuration');
    }
  };
  const tabs: Array<[Tab, string, React.ComponentType<{ className?: string }>]> = [
    ['responses', 'Respons', ClipboardList],
    ['configuration', 'Konfigurasi', Settings2],
    ['integrations', 'Google Sheets', Database],
    ['settings', 'Jadwal Campaign', CalendarDays],
  ];

  if (!draft) return <main className="grid min-h-screen place-items-center bg-[#FDF2F2]"><p>Memuat panel admin…</p></main>;
  return (
    <div className="min-h-dvh bg-[#FBF7F8] text-[#2D2025] lg:grid lg:grid-cols-[244px_minmax(0,1fr)] lg:grid-rows-[64px_minmax(0,1fr)]">
      <aside className="border-b border-[#E7D8DD] bg-[#F8F0F2] lg:row-span-full lg:flex lg:min-h-dvh lg:flex-col lg:border-b-0 lg:border-r">
        <div className="flex h-16 items-center justify-between px-5 lg:border-b lg:border-[#E7D8DD]">
          <div>
            <strong className="font-serif-display text-xl text-[#321D25]">JASEU</strong>
            <p className="text-[11px] text-[#79636C]">Hairglow Affair</p>
          </div>
          <button type="button" onClick={onPublic} className="rounded-md border border-[#D8C2CA] bg-white p-2 text-[#5B4650] hover:bg-[#FFF9FB] lg:hidden cursor-pointer" aria-label="Lihat form publik"><Eye className="h-4 w-4" /></button>
        </div>
        <nav aria-label="Menu admin" className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-1 lg:flex-col lg:overflow-visible lg:py-5">
          <p className="hidden px-2 pb-2 text-[11px] font-medium uppercase tracking-[0.08em] text-[#806A73] lg:block">Workspace</p>
          {tabs.map(([id, label, Icon]) => (
            <button key={id} type="button" onClick={() => setTab(id)} aria-current={tab === id ? 'page' : undefined} className={`flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-md px-3 py-2.5 text-left text-[13px] font-medium transition-colors duration-150 motion-reduce:transition-none cursor-pointer ${tab === id ? 'bg-[#F0DDE4] text-[#811B43]' : 'text-[#66515A] hover:bg-white hover:text-[#2D2025]'}`}>
              <Icon className={`h-4 w-4 ${tab === id ? 'text-[#B7195A]' : 'text-[#806A73]'}`} />{label}
            </button>
          ))}
        </nav>
        <footer className="hidden border-t border-[#E7D8DD] p-3 lg:block">
          <button type="button" onClick={onLogout} className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-[13px] text-[#66515A] hover:bg-white hover:text-[#2D2025] cursor-pointer"><LogOut className="h-4 w-4" />Logout</button>
        </footer>
      </aside>

      <header className="sticky top-0 z-20 hidden h-16 items-center justify-between border-b border-[#E7D8DD] bg-white px-6 lg:col-start-2 lg:flex">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#806A73]">Campaign workspace</p>
          <p className="text-sm font-medium text-[#38262D]">{draft.page.title}</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={onPublic} className="rounded-md border border-[#D8C2CA] bg-white px-3 py-2 text-xs font-medium text-[#4C3941] hover:bg-[#FFF9FB] cursor-pointer"><Eye className="mr-1.5 inline h-4 w-4" />Lihat Form</button>
          <button type="button" onClick={onLogout} className="rounded-md p-2 text-[#6D5660] hover:bg-[#F8F0F2] cursor-pointer" aria-label="Logout"><LogOut className="h-4 w-4" /></button>
        </div>
      </header>

      <main className="min-w-0 overflow-y-auto p-4 sm:p-6 lg:col-start-2 lg:row-start-2 lg:h-[calc(100dvh-64px)] lg:p-8">
        {tab === 'responses' && <SubmissionsSection submissions={submissions} versions={versions} summaryFieldIds={draft.schema.summaryFieldIds} onStatus={async (id, status) => { const response = await fetch(`/api/admin/submissions/${id}/status`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) }); if (response.ok) setSubmissions((items) => items.map((item) => item.id === id ? { ...item, status } : item)); }} onDelete={async (id) => { const response = await fetch(`/api/admin/submissions/${id}`, { method: 'DELETE' }); if (response.ok) setSubmissions((items) => items.filter((item) => item.id !== id)); }} onSync={async () => { const response = await fetch('/api/admin/sheets/sync', { method: 'POST' }); const data = await response.json(); if (data.submissions) setSubmissions(data.submissions); return data.error ? `Sync gagal: ${data.error}` : `${data.synced} respons tersinkron.`; }} />}
        {tab === 'configuration' && <ConfigurationWorkspace draft={draft} versions={versions} dirty={dirty} message={message} onDraftChange={updateDraft} onPreview={() => setShowPreview(true)} onSave={() => void save()} onPublish={() => void publish()} onRestore={restoreVersion} />}
        {tab === 'integrations' && <SettingsPageActions dirty={dirty} message={message} onSave={() => void save()}><Integrations draft={draft} onChange={updateDraft} onSync={async () => { const response = await fetch('/api/admin/sheets/sync', { method: 'POST' }); const data = await response.json(); setMessage(data.error ? `Sync gagal: ${data.error}` : `${data.synced} respons tersinkron.`); }} /></SettingsPageActions>}
        {tab === 'settings' && <SettingsPageActions dirty={dirty} message={message} onSave={() => void save()}><CampaignSettings draft={draft} onChange={updateDraft} /></SettingsPageActions>}
      </main>
      {showPreview && <DraftPreview draft={draft} onClose={() => setShowPreview(false)} />}
    </div>
  );
}

function ConfigurationWorkspace({ draft, versions, dirty, message, onDraftChange, onPreview, onSave, onPublish, onRestore }: {
  draft: CampaignDraft;
  versions: VersionInfo[];
  dirty: boolean;
  message: string;
  onDraftChange: (draft: CampaignDraft) => void;
  onPreview: () => void;
  onSave: () => void;
  onPublish: () => void;
  onRestore: (id: string) => void;
}) {
  const [section, setSection] = useState<'form' | 'page' | 'history'>('form');
  const activeVersion = versions[0]?.versionNumber || 1;
  const activeFields = draft.schema.fields.filter((field) => !field.archived).length;
  const sections = [
    ['form', 'Isi Form', FileText],
    ['page', 'Banner & Teks', Image],
    ['history', 'Riwayat Versi', History],
  ] as const;
  return <section className="mx-auto max-w-[1180px] space-y-6">
    <div className="overflow-hidden rounded-lg border border-[#E5D2D9] bg-white">
      <div className="grid lg:grid-cols-[minmax(0,3fr)_minmax(260px,2fr)]">
        <div className="p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-sm bg-[#F2E2E8] px-2 py-1 font-medium text-[#8E1745]">Versi aktif {activeVersion}</span>
            <span className="text-[#7A626C]">{activeFields} field aktif</span>
            <span aria-hidden="true" className="text-[#C3AAB3]">·</span>
            <span className={draft.manuallyOpen ? 'text-green-700' : 'text-amber-700'}>{draft.manuallyOpen ? 'Pendaftaran dibuka' : 'Pendaftaran ditutup'}</span>
          </div>
          <p className="mt-5 text-[11px] font-medium uppercase tracking-[0.08em] text-[#A02A58]">Konfigurasi campaign</p>
          <h1 className="mt-1 max-w-2xl font-serif-display text-[clamp(1.75rem,3vw,2.5rem)] leading-[1.08] text-[#321D25]">Atur pengalaman pendaftaran dalam satu tempat.</h1>
          <p className="mt-3 max-w-prose text-sm leading-6 text-[#6C555F]">Susun pertanyaan, perbarui banner dan teks, lalu publikasikan ketika semuanya siap. Draft tidak mengubah form yang sedang aktif.</p>
          <div className="mt-6 flex flex-wrap gap-2">
            <button type="button" onClick={onPreview} className="inline-flex items-center gap-2 rounded-md border border-[#D8C2CA] bg-white px-4 py-2.5 text-sm font-medium text-[#4C3941] hover:bg-[#FFF8FA] cursor-pointer"><Eye className="h-4 w-4" />Preview</button>
            <button type="button" onClick={onSave} className="inline-flex items-center gap-2 rounded-md bg-[#F1E4E8] px-4 py-2.5 text-sm font-medium text-[#6D2943] hover:bg-[#EBD8DF] cursor-pointer"><Save className="h-4 w-4" />Simpan Draft</button>
            <button type="button" onClick={onPublish} className="inline-flex items-center gap-2 rounded-md bg-[#A51D50] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#881541] cursor-pointer"><Send className="h-4 w-4" />{dirty ? 'Simpan & Publikasikan' : 'Publikasikan'}</button>
          </div>
          <div className="mt-4 min-h-5" aria-live="polite">{dirty && <span className="text-xs font-medium text-amber-700">Perubahan belum disimpan.</span>}{message && <span className="text-xs text-[#6C555F]">{message}</span>}</div>
        </div>
        <div className="relative min-h-56 overflow-hidden border-t border-[#E5D2D9] bg-[#F5E8EC] lg:border-l lg:border-t-0">
          {draft.page.bannerUrl ? <img src={draft.page.bannerUrl} alt={draft.page.bannerAlt} className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: `${draft.page.focalX}% ${draft.page.focalY}%` }} /> : <div className="grid h-full place-items-center text-sm text-[#806A73]">Belum ada banner</div>}
          <div className="absolute inset-x-0 bottom-0 bg-black/65 p-5 text-white">
            <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-[#F7DCE6]">Preview campaign</p>
            <p className="mt-1 font-serif-display text-xl leading-tight">{draft.page.title}</p>
          </div>
        </div>
      </div>
      <nav aria-label="Bagian konfigurasi" className="flex gap-5 overflow-x-auto border-t border-[#E5D2D9] px-5 sm:px-8">
        {sections.map(([id, label, Icon]) => <button key={id} type="button" onClick={() => setSection(id)} aria-current={section === id ? 'page' : undefined} className={`flex shrink-0 items-center gap-2 border-b-2 px-0 py-3.5 text-sm font-medium transition-colors duration-150 motion-reduce:transition-none cursor-pointer ${section === id ? 'border-[#A51D50] text-[#7D153D]' : 'border-transparent text-[#78616A] hover:text-[#321D25]'}`}><Icon className="h-4 w-4" />{label}</button>)}
      </nav>
    </div>
    {section === 'form' && <FormBuilder schema={draft.schema} onChange={(schema) => onDraftChange({ ...draft, schema })} />}
    {section === 'page' && <Appearance page={draft.page} onChange={(page) => onDraftChange({ ...draft, page })} />}
    {section === 'history' && <VersionHistory versions={versions} onRestore={onRestore} />}
  </section>;
}

function SettingsPageActions({ dirty, message, onSave, children }: { dirty: boolean; message: string; onSave: () => void; children: React.ReactNode }) {
  return <div className="mx-auto max-w-5xl"><div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div aria-live="polite">{dirty && <span className="text-xs font-medium text-amber-700">Perubahan belum disimpan.</span>}{message && <p className="text-xs text-[#6C555F]">{message}</p>}</div><button type="button" onClick={onSave} className="inline-flex items-center gap-2 rounded-md bg-[#A51D50] px-4 py-2 text-sm font-medium text-white hover:bg-[#881541] cursor-pointer"><Save className="h-4 w-4" />Simpan Perubahan</button></div>{children}</div>;
}

function DraftPreview({ draft, onClose }: { draft: CampaignDraft; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); return () => ref.current?.close(); }, []);
  return <dialog ref={ref} aria-labelledby="draft-preview-title" onCancel={(event) => { event.preventDefault(); onClose(); }} className="m-auto max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-0 shadow-xl backdrop:bg-black/60"><header className="sticky top-0 z-10 flex items-center justify-between border-b border-[#E2C7D0] bg-white p-4"><div><p className="text-xs font-semibold text-[#B7195A]">DRAFT PREVIEW</p><h2 id="draft-preview-title" className="text-xl font-semibold">{draft.page.title}</h2></div><button type="button" onClick={onClose} className="rounded-md border border-[#D9B8C3] px-3 py-2 text-xs font-semibold cursor-pointer">Tutup</button></header>{draft.page.bannerUrl && <img src={draft.page.bannerUrl} alt={draft.page.bannerAlt} className="h-52 w-full object-cover" style={{ objectPosition: `${draft.page.focalX}% ${draft.page.focalY}%` }} />}<div className="space-y-5 p-6"><p className="text-sm text-[#65545B]">{draft.page.description}</p>{draft.schema.fields.filter((field) => !field.archived).map((field) => field.type === 'content' ? <section key={field.id}><h3 className="font-semibold">{field.label}</h3><p className="text-sm text-[#65545B]">{field.content}</p></section> : <div key={field.id} className="space-y-1"><label className="text-sm font-semibold">{field.label}{field.required && <span className="text-[#B7195A]"> *</span>}</label>{field.type === 'long_text' ? <textarea disabled placeholder={field.placeholder} className="w-full rounded-md border border-[#D9B8C3] bg-white px-3 py-2" /> : ['select', 'radio', 'checkbox_group'].includes(field.type) ? <div className="space-y-1">{field.options?.map((option) => <div key={option.id} className="rounded-md border border-[#E2C7D0] p-2 text-sm">○ {option.label}</div>)}</div> : field.type === 'file' ? <div className="rounded-md border-2 border-dashed border-[#D9B8C3] p-4 text-sm text-[#65545B]">Area upload file</div> : <input disabled type={field.type === 'number' ? 'number' : 'text'} placeholder={field.placeholder} className="w-full rounded-md border border-[#D9B8C3] bg-white px-3 py-2" />}</div>)}<button type="button" disabled className="w-full rounded-md bg-[#B7195A] px-4 py-3 text-sm font-semibold text-white">{draft.page.submitLabel}</button></div></dialog>;
}

const FIELD_TYPES: Array<[FieldType, string]> = [['short_text', 'Teks pendek'], ['long_text', 'Teks panjang'], ['number', 'Angka'], ['email', 'Email'], ['phone', 'Telepon'], ['url', 'URL'], ['date', 'Tanggal'], ['select', 'Dropdown'], ['radio', 'Pilihan tunggal'], ['checkbox_group', 'Pilihan jamak'], ['file', 'Upload file'], ['content', 'Teks informasi']];
const fieldTypeLabel = (type: FieldType) => FIELD_TYPES.find(([id]) => id === type)?.[1] || type;
const newId = () => crypto.randomUUID();

function FormBuilder({ schema, onChange }: { schema: FormSchema; onChange: (schema: FormSchema) => void }) {
  const [selectedId, setSelectedId] = useState(schema.fields[0]?.id || '');
  const [addType, setAddType] = useState<FieldType>('short_text');
  const [dragId, setDragId] = useState('');
  const selected = schema.fields.find((field) => field.id === selectedId);
  const setFields = (fields: FormField[]) => onChange({ ...schema, fields });
  const update = (field: FormField) => setFields(schema.fields.map((item) => item.id === field.id ? field : item));
  const move = (id: string, delta: number) => { const index = schema.fields.findIndex((field) => field.id === id); const next = index + delta; if (next < 0 || next >= schema.fields.length) return; const fields = [...schema.fields]; [fields[index], fields[next]] = [fields[next], fields[index]]; setFields(fields); };
  const add = () => { const id = newId(); const choice = ['select', 'radio', 'checkbox_group'].includes(addType); const field: FormField = { id, key: `field_${id.slice(0, 8)}`, type: addType, label: addType === 'content' ? 'Bagian Baru' : 'Pertanyaan Baru', required: addType !== 'content', ...(choice ? { options: [{ id: newId(), label: 'Pilihan 1' }] } : {}), ...(addType === 'file' ? { validation: { allowedFileTypes: ['image'], maxFileMb: 5 } } : {}) }; setFields([...schema.fields, field]); setSelectedId(id); };
  const duplicate = (field: FormField) => { const id = newId(); const copy = { ...structuredClone(field), id, key: `${field.key}_copy`, label: `${field.label} (salinan)`, options: field.options?.map((option) => ({ ...option, id: newId() })) }; setFields([...schema.fields, copy]); setSelectedId(id); };
  const archive = (field: FormField) => { if (field.id === schema.identityFieldId) return alert('Pilih identity field lain sebelum mengarsipkan field ini.'); update({ ...field, archived: true }); };
  const drop = (targetId: string) => { if (!dragId || dragId === targetId) return; const fields = [...schema.fields]; const from = fields.findIndex((field) => field.id === dragId); const to = fields.findIndex((field) => field.id === targetId); const [item] = fields.splice(from, 1); fields.splice(to, 0, item); setFields(fields); setDragId(''); };
  return <section><div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#A02A58]">Isi form</p><h2 className="mt-1 font-serif-display text-2xl text-[#321D25]">Pertanyaan pendaftaran</h2><p className="mt-1 max-w-prose text-sm text-[#6C555F]">Klik field untuk mengatur isinya. Tarik untuk mengubah urutan, atau gunakan tombol panah.</p></div><span className="text-xs text-[#806A73]">{schema.fields.filter((field) => !field.archived).length} aktif · {schema.fields.filter((field) => field.archived).length} arsip</span></div><div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
    <div className="space-y-3"><div className="flex gap-2 rounded-lg border border-[#E2C7D0] bg-white p-3"><select aria-label="Jenis field baru" value={addType} onChange={(event) => setAddType(event.target.value as FieldType)} className="min-w-0 flex-1 rounded-md border border-[#D9B8C3] px-3 text-sm">{FIELD_TYPES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select><button type="button" onClick={add} className="rounded-md bg-[#B7195A] px-4 py-2 text-sm font-semibold text-white cursor-pointer"><Plus className="mr-1 inline h-4 w-4" />Tambah</button></div>{schema.fields.map((field, index) => <article key={field.id} draggable onDragStart={() => setDragId(field.id)} onDragOver={(event) => event.preventDefault()} onDrop={() => drop(field.id)} className={`flex items-center gap-3 rounded-lg border bg-white p-3 ${selectedId === field.id ? 'border-[#B7195A] ring-1 ring-[#B7195A]' : 'border-[#E2C7D0]'} ${field.archived ? 'opacity-55' : ''}`}><GripVertical className="h-5 w-5 text-[#8C737C]" /><span className="w-6 text-xs text-[#65545B]">{index + 1}</span><button type="button" onClick={() => setSelectedId(field.id)} className="min-w-0 flex-1 text-left cursor-pointer"><strong className="block truncate text-sm">{field.label}</strong><span className="text-xs text-[#65545B]">{fieldTypeLabel(field.type)}{field.required ? ' · wajib' : ''}{field.archived ? ' · diarsipkan' : ''}</span></button><button type="button" aria-label="Naik" onClick={(event) => { event.stopPropagation(); move(field.id, -1); }} className="rounded p-1 hover:bg-[#FDF2F2] cursor-pointer"><ArrowUp className="h-4 w-4" /></button><button type="button" aria-label="Turun" onClick={(event) => { event.stopPropagation(); move(field.id, 1); }} className="rounded p-1 hover:bg-[#FDF2F2] cursor-pointer"><ArrowDown className="h-4 w-4" /></button></article>)}</div>
    <aside className="h-fit rounded-lg border border-[#E5D2D9] bg-white p-5 xl:sticky xl:top-6">{selected ? <FieldEditor field={selected} schema={schema} onUpdate={update} onSchema={onChange} onDuplicate={() => duplicate(selected)} onArchive={() => archive(selected)} /> : <p className="text-sm text-[#65545B]">Pilih field untuk diedit.</p>}</aside>
  </div><RuleEditor schema={schema} onChange={onChange} /></section>;
}

function RuleEditor({ schema, onChange }: { schema: FormSchema; onChange: (schema: FormSchema) => void }) {
  const numericFields = schema.fields.filter((field) => field.type === 'number' && !field.archived);
  const updateRule = (id: string, partial: Partial<FormSchema['rules'][number]>) => onChange({ ...schema, rules: schema.rules.map((rule) => rule.id === id ? { ...rule, ...partial } : rule) });
  const addRule = () => onChange({ ...schema, rules: [...schema.rules, { id: newId(), type: 'sum_min', fieldIds: numericFields.slice(0, 2).map((field) => field.id), minimum: 0, label: 'Total minimum', failureMessage: 'Nilai minimum belum terpenuhi.', presentation: 'progress' }] });
  return <div className="mt-6 rounded-lg border border-[#E2C7D0] bg-white p-5"><div className="flex items-center justify-between gap-3"><div><p className="text-xs font-medium text-[#806A73]">Aturan antar-field</p><h2 className="text-xl font-semibold">Validasi Gabungan Angka</h2></div><button type="button" onClick={addRule} disabled={!numericFields.length} className="rounded-md border border-[#D9B8C3] px-3 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer"><Plus className="mr-1 inline h-4 w-4" />Tambah Rule</button></div><div className="mt-4 space-y-4">{schema.rules.map((rule) => <div key={rule.id} className="rounded-lg border border-[#EAD8DE] bg-[#FDF5F8] p-4"><div className="grid gap-3 md:grid-cols-2"><label className="text-xs font-semibold">Label<input value={rule.label} onChange={(event) => updateRule(rule.id, { label: event.target.value })} className="mt-1 w-full rounded-md border border-[#D9B8C3] bg-white px-3 py-2 text-sm" /></label><label className="text-xs font-semibold">Nilai minimum<input type="number" min="0" value={rule.minimum} onChange={(event) => updateRule(rule.id, { minimum: Number(event.target.value) })} className="mt-1 w-full rounded-md border border-[#D9B8C3] bg-white px-3 py-2 text-sm" /></label></div><fieldset className="mt-3"><legend className="text-xs font-semibold">Field angka yang dijumlahkan</legend><div className="mt-2 flex flex-wrap gap-3">{numericFields.map((field) => <label key={field.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={rule.fieldIds.includes(field.id)} onChange={(event) => updateRule(rule.id, { fieldIds: event.target.checked ? [...rule.fieldIds, field.id] : rule.fieldIds.filter((id) => id !== field.id) })} />{field.label}</label>)}</div></fieldset><label className="mt-3 block text-xs font-semibold">Pesan gagal<input value={rule.failureMessage} onChange={(event) => updateRule(rule.id, { failureMessage: event.target.value })} className="mt-1 w-full rounded-md border border-[#D9B8C3] bg-white px-3 py-2 text-sm" /></label><button type="button" onClick={() => onChange({ ...schema, rules: schema.rules.filter((item) => item.id !== rule.id) })} className="mt-3 text-xs font-semibold text-red-700 underline cursor-pointer">Hapus rule</button></div>)}</div></div>;
}

function FieldEditor({ field, schema, onUpdate, onSchema, onDuplicate, onArchive }: { field: FormField; schema: FormSchema; onUpdate: (field: FormField) => void; onSchema: (schema: FormSchema) => void; onDuplicate: () => void; onArchive: () => void }) {
  const choice = ['select', 'radio', 'checkbox_group'].includes(field.type);
  const input = 'w-full rounded-md border border-[#D9B8C3] px-3 py-2 text-sm';
  return <div className="space-y-4"><div><p className="text-xs font-medium text-[#806A73]">Pengaturan field</p><h2 className="text-xl font-semibold text-black">{field.label}</h2></div><label className="block text-xs font-semibold">Label<input value={field.label} onChange={(event) => onUpdate({ ...field, label: event.target.value })} className={`${input} mt-1`} /></label><label className="block text-xs font-semibold">Help text<textarea value={field.helpText || ''} onChange={(event) => onUpdate({ ...field, helpText: event.target.value })} className={`${input} mt-1`} rows={2} /></label>{field.type !== 'content' && <label className="block text-xs font-semibold">Placeholder<input value={field.placeholder || ''} onChange={(event) => onUpdate({ ...field, placeholder: event.target.value })} className={`${input} mt-1`} /></label>}{field.type === 'content' && <label className="block text-xs font-semibold">Isi informasi<textarea value={field.content || ''} onChange={(event) => onUpdate({ ...field, content: event.target.value })} className={`${input} mt-1`} rows={5} /></label>}{choice && <label className="block text-xs font-semibold">Pilihan (satu per baris)<textarea value={(field.options || []).map((option) => option.label).join('\n')} onChange={(event) => { const labels = event.target.value.split('\n'); onUpdate({ ...field, options: labels.map((label, index) => ({ id: field.options?.[index]?.id || newId(), label })) }); }} className={`${input} mt-1`} rows={5} /></label>}{['short_text', 'long_text', 'email', 'phone', 'url'].includes(field.type) && <div className="grid grid-cols-2 gap-2"><label className="text-xs font-semibold">Min. karakter<input type="number" min="0" value={field.validation?.minLength ?? ''} onChange={(event) => onUpdate({ ...field, validation: { ...field.validation, minLength: event.target.value === '' ? undefined : Number(event.target.value) } })} className={`${input} mt-1`} /></label><label className="text-xs font-semibold">Maks. karakter<input type="number" min="1" value={field.validation?.maxLength ?? ''} onChange={(event) => onUpdate({ ...field, validation: { ...field.validation, maxLength: event.target.value === '' ? undefined : Number(event.target.value) } })} className={`${input} mt-1`} /></label></div>}{field.type === 'number' && <div className="grid grid-cols-2 gap-2"><label className="text-xs font-semibold">Minimum<input type="number" value={field.validation?.min ?? ''} onChange={(event) => onUpdate({ ...field, validation: { ...field.validation, min: event.target.value === '' ? undefined : Number(event.target.value) } })} className={`${input} mt-1`} /></label><label className="text-xs font-semibold">Maksimum<input type="number" value={field.validation?.max ?? ''} onChange={(event) => onUpdate({ ...field, validation: { ...field.validation, max: event.target.value === '' ? undefined : Number(event.target.value) } })} className={`${input} mt-1`} /></label></div>}{field.type === 'file' && <><label className="block text-xs font-semibold">Tipe file<select value={(field.validation?.allowedFileTypes || ['image']).join(',')} onChange={(event) => onUpdate({ ...field, validation: { ...field.validation, allowedFileTypes: event.target.value.split(',') as Array<'image' | 'pdf'> } })} className={`${input} mt-1`}><option value="image">Gambar</option><option value="pdf">PDF</option><option value="image,pdf">Gambar dan PDF</option></select></label><label className="block text-xs font-semibold">Maksimal MB<input type="number" min="1" max="10" value={field.validation?.maxFileMb || 5} onChange={(event) => onUpdate({ ...field, validation: { ...field.validation, maxFileMb: Number(event.target.value) } })} className={`${input} mt-1`} /></label></>}{field.type !== 'content' && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!field.required} onChange={(event) => onUpdate({ ...field, required: event.target.checked })} />Wajib diisi</label>}{['short_text', 'email', 'phone'].includes(field.type) && <label className="flex items-center gap-2 text-sm"><input type="radio" name="identity" checked={schema.identityFieldId === field.id} onChange={() => onSchema({ ...schema, identityFieldId: field.id, fields: schema.fields.map((item) => item.id === field.id ? { ...item, required: true } : item) })} />Jadikan identitas utama</label>}{field.type !== 'content' && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={schema.summaryFieldIds.includes(field.id)} onChange={(event) => onSchema({ ...schema, summaryFieldIds: event.target.checked ? [...schema.summaryFieldIds.filter((id) => id !== field.id), field.id].slice(-5) : schema.summaryFieldIds.filter((id) => id !== field.id) })} />Tampilkan di tabel respons</label>}<div className="flex gap-2 border-t border-[#E2C7D0] pt-4"><button type="button" onClick={onDuplicate} className="rounded-md border border-[#D9B8C3] px-3 py-2 text-xs font-semibold cursor-pointer"><Copy className="mr-1 inline h-4 w-4" />Duplikat</button><button type="button" onClick={field.archived ? () => onUpdate({ ...field, archived: false }) : onArchive} className={`rounded-md border px-3 py-2 text-xs font-semibold cursor-pointer ${field.archived ? 'border-green-300 text-green-700' : 'border-red-300 text-red-700'}`}><Trash2 className="mr-1 inline h-4 w-4" />{field.archived ? 'Aktifkan' : 'Arsipkan'}</button></div></div>;
}

function Appearance({ page, onChange }: { page: PageConfig; onChange: (page: PageConfig) => void }) {
  const input = 'mt-1.5 w-full rounded-md border border-[#D8C2CA] bg-white px-3 py-2.5 text-sm text-[#38262D] placeholder:text-[#806A73]';
  const update = (partial: Partial<PageConfig>) => onChange({ ...page, ...partial });
  const upload = async (file: File) => { const body = new FormData(); body.append('banner', file); const response = await fetch('/api/admin/assets/banner', { method: 'POST', body }); const data = await response.json(); if (response.ok) update({ bannerUrl: data.asset.url }); else alert(data.error); };
  return <section><div className="mb-5"><p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#A02A58]">Banner & teks</p><h2 className="mt-1 font-serif-display text-2xl text-[#321D25]">Wajah campaign Anda</h2><p className="mt-1 max-w-prose text-sm text-[#6C555F]">Atur visual utama dan copy yang dibaca pendaftar. Perubahan tetap menjadi draft sampai dipublikasikan.</p></div><div className="grid items-start gap-6 xl:grid-cols-[minmax(320px,2fr)_minmax(0,3fr)]"><div className="space-y-5 rounded-lg border border-[#E5D2D9] bg-white p-5 xl:sticky xl:top-6"><div className="overflow-hidden rounded-lg border border-[#EADCE1] bg-[#F5E8EC]"><div className="relative aspect-[4/3]"><img src={page.bannerUrl} alt={page.bannerAlt} className="h-full w-full object-cover" style={{ objectPosition: `${page.focalX}% ${page.focalY}%` }} /><div className="absolute inset-x-0 bottom-0 bg-black/65 p-4 text-white"><p className="text-[10px] uppercase tracking-[0.08em] text-[#F7DCE6]">{page.eyebrow}</p><p className="mt-1 font-serif-display text-lg leading-tight">{page.title}</p></div></div></div><label className="block text-xs font-medium text-[#4C3941]">Ganti gambar banner<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => event.target.files?.[0] && void upload(event.target.files[0])} className="mt-2 block w-full text-xs text-[#6C555F] file:mr-3 file:rounded-md file:border-0 file:bg-[#F1E4E8] file:px-3 file:py-2 file:text-xs file:font-medium file:text-[#6D2943]" /></label><label className="block text-xs font-medium text-[#4C3941]">Alt text<input value={page.bannerAlt} onChange={(event) => update({ bannerAlt: event.target.value })} className={input} /></label><div className="grid grid-cols-2 gap-4"><label className="text-xs font-medium text-[#4C3941]">Fokus horizontal<span className="float-right font-mono-tabular text-[#806A73]">{page.focalX}%</span><input type="range" min="0" max="100" value={page.focalX} onChange={(event) => update({ focalX: Number(event.target.value) })} className="mt-3 w-full accent-[#A51D50]" /></label><label className="text-xs font-medium text-[#4C3941]">Fokus vertikal<span className="float-right font-mono-tabular text-[#806A73]">{page.focalY}%</span><input type="range" min="0" max="100" value={page.focalY} onChange={(event) => update({ focalY: Number(event.target.value) })} className="mt-3 w-full accent-[#A51D50]" /></label></div></div><div className="rounded-lg border border-[#E5D2D9] bg-white"><div className="border-b border-[#EEE1E5] px-5 py-4"><h3 className="text-sm font-semibold text-[#38262D]">Teks halaman publik</h3><p className="mt-1 text-xs text-[#806A73]">Gunakan bahasa singkat dan jelas untuk pendaftar.</p></div><div className="grid gap-4 p-5 sm:grid-cols-2">{([['eyebrow', 'Label kecil'], ['title', 'Judul campaign'], ['description', 'Deskripsi'], ['officialIgHandle', 'Username Instagram'], ['officialIgUrl', 'URL Instagram'], ['submitLabel', 'Teks tombol submit'], ['consentText', 'Teks persetujuan'], ['successTitle', 'Judul setelah berhasil'], ['successMessage', 'Pesan setelah berhasil'], ['closedMessage', 'Pesan ketika ditutup']] as Array<[keyof PageConfig, string]>).map(([key, label]) => <label key={key} className={`block text-xs font-medium text-[#4C3941] ${['description', 'consentText', 'successMessage', 'closedMessage'].includes(key) ? 'sm:col-span-2' : ''}`}>{label}{['description', 'consentText', 'successMessage', 'closedMessage'].includes(key) ? <textarea value={String(page[key])} onChange={(event) => update({ [key]: event.target.value })} className={input} rows={3} /> : <input value={String(page[key])} onChange={(event) => update({ [key]: event.target.value })} className={input} />}</label>)}</div></div></div></section>;
}

function VersionHistory({ versions, onRestore }: { versions: VersionInfo[]; onRestore: (id: string) => void }) { return <section><div className="mb-5"><p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#A02A58]">Riwayat versi</p><h2 className="mt-1 font-serif-display text-2xl text-[#321D25]">Versi yang pernah dipublikasikan</h2><p className="mt-1 max-w-prose text-sm text-[#6C555F]">Versi aktif berada paling atas. Menyalin versi lama hanya mengubah draft; form publik tetap aman sampai Anda menekan Publikasikan.</p></div><div className="overflow-hidden rounded-lg border border-[#E5D2D9] bg-white">{versions.map((version, index) => <div key={version.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEE1E5] p-4 last:border-0"><div className="flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-md bg-[#F5E8EC] font-mono-tabular text-sm font-semibold text-[#8E1745]">v{version.versionNumber}</span><div><div className="flex items-center gap-2"><strong className="text-sm text-[#38262D]">{version.page.title}</strong>{index === 0 && <span className="rounded-sm bg-green-100 px-2 py-0.5 text-[11px] font-medium text-green-800">Aktif</span>}</div><p className="text-xs text-[#806A73]">{new Date(version.publishedAt).toLocaleString('id-ID')} · {version.schema.fields.filter((field) => !field.archived).length} field</p></div></div><button type="button" onClick={() => onRestore(version.id)} className="rounded-md border border-[#D8C2CA] bg-white px-3 py-2 text-xs font-medium text-[#5C4650] hover:bg-[#FFF8FA] cursor-pointer">Gunakan sebagai draft</button></div>)}</div></section>; }
function Integrations({ draft, onChange, onSync }: { draft: CampaignDraft; onChange: (draft: CampaignDraft) => void; onSync: () => void }) { return <section><p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#A02A58]">Integrasi</p><h1 className="mt-1 font-serif-display text-2xl text-[#321D25]">Google Sheets</h1><div className="mt-5 max-w-2xl space-y-4 rounded-lg border border-[#E5D2D9] bg-white p-5"><p className="text-sm text-[#65545B]">Respons menggunakan kolom dinamis berdasarkan ID field. Field baru ditambahkan sebagai kolom baru.</p><label className="block text-xs font-semibold">URL Google Form eksternal (opsional)<input type="url" value={draft.externalGFormUrl} onChange={(event) => onChange({ ...draft, externalGFormUrl: event.target.value })} className="mt-1 w-full rounded-md border border-[#D9B8C3] px-3 py-2 text-sm" /></label><button type="button" onClick={onSync} className="rounded-md bg-[#B7195A] px-4 py-2 text-sm font-semibold text-white cursor-pointer">Sync Sekarang</button></div></section>; }
function CampaignSettings({ draft, onChange }: { draft: CampaignDraft; onChange: (draft: CampaignDraft) => void }) { return <section><p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#A02A58]">Jadwal campaign</p><h1 className="mt-1 font-serif-display text-2xl text-[#321D25]">Ketersediaan Form</h1><div className="mt-5 max-w-2xl space-y-4 rounded-lg border border-[#E5D2D9] bg-white p-5"><label className="flex items-center gap-3 text-sm font-semibold"><input type="checkbox" checked={draft.manuallyOpen} onChange={(event) => onChange({ ...draft, manuallyOpen: event.target.checked })} />Form dibuka secara manual</label><label className="block text-xs font-semibold">Jadwal buka (opsional)<input type="datetime-local" value={draft.opensAt?.slice(0, 16) || ''} onChange={(event) => onChange({ ...draft, opensAt: event.target.value ? new Date(event.target.value).toISOString() : null })} className="mt-1 w-full rounded-md border border-[#D9B8C3] px-3 py-2 text-sm" /></label><label className="block text-xs font-semibold">Jadwal tutup (opsional)<input type="datetime-local" value={draft.closesAt?.slice(0, 16) || ''} onChange={(event) => onChange({ ...draft, closesAt: event.target.value ? new Date(event.target.value).toISOString() : null })} className="mt-1 w-full rounded-md border border-[#D9B8C3] px-3 py-2 text-sm" /></label></div></section>; }

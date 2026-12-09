import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Eye, RefreshCw, Trash2, X } from 'lucide-react';
import { FormSchema, SubmissionSummary, displayAnswer } from '../types';

interface VersionInfo { id: string; versionNumber: number; schema: FormSchema }
interface Props {
  submissions: SubmissionSummary[];
  versions: VersionInfo[];
  summaryFieldIds: string[];
  onStatus: (id: string, status: SubmissionSummary['status']) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onSync: () => Promise<string>;
}

export function SubmissionsSection({ submissions, versions, summaryFieldIds, onStatus, onDelete, onSync }: Props) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('ALL');
  const [detail, setDetail] = useState<SubmissionSummary | null>(null);
  const [syncMessage, setSyncMessage] = useState('');
  const versionMap = useMemo(() => new Map(versions.map((version) => [version.id, version])), [versions]);
  const currentSchema = versions[0]?.schema;
  const filtered = submissions.filter((submission) => {
    const text = `${submission.registrationCode} ${submission.identityValue} ${JSON.stringify(submission.answers)}`.toLowerCase();
    return (status === 'ALL' || submission.status === status) && text.includes(query.toLowerCase());
  });
  const fieldLabel = (id: string) => currentSchema?.fields.find((field) => field.id === id)?.label || id;
  const answer = (submission: SubmissionSummary, id: string) => {
    const schema = versionMap.get(submission.formVersionId)?.schema;
    const field = schema?.fields.find((item) => item.id === id);
    if (submission.files[id]) return submission.files[id].originalName;
    return field ? displayAnswer(field, submission.answers[id]) : '—';
  };

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-xs font-semibold text-[#B7195A]">RESPONSES</p><h1 className="text-3xl font-semibold text-black">Data Pendaftar ({submissions.length})</h1></div>
        <div className="flex gap-2">
          <button type="button" onClick={async () => setSyncMessage(await onSync())} className="rounded-md border border-[#D9B8C3] bg-white px-4 py-2 text-xs font-semibold cursor-pointer hover:bg-[#FDF2F2]"><RefreshCw className="mr-1 inline h-4 w-4" />Sync Sheets</button>
          <a href="/api/admin/submissions/export.csv" className="rounded-md bg-[#B7195A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#99164B]"><Download className="mr-1 inline h-4 w-4" />Unduh CSV</a>
        </div>
      </div>
      {syncMessage && <p role="status" className="text-xs text-[#3B3B3B]">{syncMessage}</p>}
      <div className="flex flex-col gap-3 rounded-lg border border-[#E7CCD5] bg-white p-4 sm:flex-row">
        <input aria-label="Cari pendaftar" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari nama, kode, atau jawaban…" className="min-h-10 flex-1 rounded-md border border-[#D9B8C3] px-3 text-sm" />
        <select aria-label="Filter status" value={status} onChange={(event) => setStatus(event.target.value)} className="rounded-md border border-[#D9B8C3] px-3 text-sm"><option value="ALL">Semua status</option><option value="Pending">Menunggu</option><option value="Reviewed">Ditinjau</option><option value="Approved">Disetujui</option></select>
      </div>
      <div className="overflow-x-auto rounded-lg border border-[#E7CCD5] bg-white">
        <table className="w-full min-w-[850px] text-left text-sm">
          <thead className="border-b border-[#E7CCD5] bg-[#FDF5F8] text-xs"><tr><th className="p-3">Identitas</th>{summaryFieldIds.map((id) => <th key={id} className="p-3">{fieldLabel(id)}</th>)}<th className="p-3">Status</th><th className="p-3">Aksi</th></tr></thead>
          <tbody>{filtered.map((submission) => <tr key={submission.id} className="border-b border-[#F0DDE3] last:border-0"><td className="p-3"><strong>{submission.identityValue}</strong><div className="text-xs text-[#65545B]">{submission.registrationCode} · v{submission.versionNumber}</div></td>{summaryFieldIds.map((id) => <td key={id} className="p-3 max-w-48 truncate">{answer(submission, id)}</td>)}<td className="p-3"><select aria-label={`Status ${submission.identityValue}`} value={submission.status} onChange={(event) => onStatus(submission.id, event.target.value as SubmissionSummary['status'])} className="rounded-md border border-[#D9B8C3] p-2 text-xs"><option value="Pending">Menunggu</option><option value="Reviewed">Ditinjau</option><option value="Approved">Disetujui</option></select></td><td className="p-3"><div className="flex gap-1"><button type="button" aria-label={`Lihat ${submission.identityValue}`} onClick={() => setDetail(submission)} className="rounded-md p-2 hover:bg-[#FDF2F2] cursor-pointer"><Eye className="h-4 w-4" /></button><button type="button" aria-label={`Hapus ${submission.identityValue}`} onClick={() => confirm('Hapus respons ini?') && onDelete(submission.id)} className="rounded-md p-2 text-red-700 hover:bg-red-50 cursor-pointer"><Trash2 className="h-4 w-4" /></button></div></td></tr>)}</tbody>
        </table>
        {!filtered.length && <p className="p-10 text-center text-sm text-[#65545B]">Tidak ada respons yang sesuai.</p>}
      </div>
      {detail && <DetailDialog submission={detail} schema={versionMap.get(detail.formVersionId)?.schema} onClose={() => setDetail(null)} />}
    </section>
  );
}

function DetailDialog({ submission, schema, onClose }: { submission: SubmissionSummary; schema?: FormSchema; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
    return () => ref.current?.close();
  }, []);
  return <dialog ref={ref} aria-labelledby="response-title" onCancel={(event) => { event.preventDefault(); onClose(); }} onMouseDown={(event) => event.target === event.currentTarget && onClose()} className="m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-xl bg-white p-0 shadow-xl backdrop:bg-black/60"><header className="sticky top-0 flex items-start justify-between border-b border-[#E7CCD5] bg-white p-5"><div><h2 id="response-title" className="text-xl font-semibold text-black">{submission.identityValue}</h2><p className="text-xs text-[#65545B]">{submission.registrationCode} · Form v{submission.versionNumber}</p></div><button type="button" aria-label="Tutup detail" onClick={onClose} className="rounded-md p-2 hover:bg-[#FDF2F2] cursor-pointer"><X className="h-5 w-5" /></button></header><dl className="divide-y divide-[#F0DDE3] p-5">{schema?.fields.filter((field) => field.type !== 'content').map((field) => <div key={field.id} className="py-3"><dt className="text-xs font-semibold text-[#65545B]">{field.label}</dt><dd className="mt-1 text-sm text-black">{submission.files[field.id] ? <a href={submission.files[field.id].url} target="_blank" rel="noreferrer" className="text-[#B7195A] underline">{submission.files[field.id].originalName}</a> : displayAnswer(field, submission.answers[field.id])}</dd></div>)}</dl></dialog>;
}

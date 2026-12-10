import React, { useMemo, useRef, useState } from 'react';
import { AlertCircle, ArrowRight, CheckCircle2, Upload } from 'lucide-react';
import { FormField, PublicFormPayload, SubmissionSummary } from '../types';

interface Props { payload: PublicFormPayload }

export function DynamicForm({ payload }: Props) {
  const { schema, page } = payload;
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [files, setFiles] = useState<Record<string, File>>({});
  const [agreed, setAgreed] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<SubmissionSummary | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const setAnswer = (id: string, value: unknown) => setAnswers((current) => ({ ...current, [id]: value }));
  const activeFields = schema.fields.filter((field) => !field.archived);
  const ruleTotals = useMemo(() => Object.fromEntries(schema.rules.map((rule) => [
    rule.id,
    rule.fieldIds.reduce((sum, id) => sum + (Number(answers[id]) || 0), 0),
  ])), [answers, schema.rules]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrors({});
    setGeneralError('');
    if (!agreed) {
      setGeneralError('Centang persetujuan sebelum mengirim pendaftaran.');
      return;
    }
    const body = new FormData();
    body.append('versionId', payload.versionId);
    body.append('submissionToken', payload.submissionToken);
    body.append('answers', JSON.stringify(answers));
    for (const [fieldId, file] of Object.entries(files)) body.append(`file:${fieldId}`, file);
    setSubmitting(true);
    try {
      const response = await fetch('/api/submissions', { method: 'POST', body });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setErrors(data.errors || {});
        setGeneralError(data.error || 'Pendaftaran gagal dikirim.');
        requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
        return;
      }
      setSubmitted(data.submission);
    } catch {
      setGeneralError('Koneksi bermasalah. Silakan coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!payload.available) {
    return <div className="p-6 sm:p-8 text-center"><h2 className="text-xl font-semibold text-black">Pendaftaran Ditutup</h2><p className="mt-2 text-sm text-[#3B3B3B]">{payload.unavailableReason || page.closedMessage}</p></div>;
  }

  if (submitted) {
    return (
      <div className="p-6 sm:p-8 space-y-5">
        <div className="rounded-xl border border-[#F48FB1] bg-[#FDF2F2] p-5">
          <div className="flex items-center gap-2 text-[#B7195A]"><CheckCircle2 className="h-6 w-6" /><h2 className="text-lg font-semibold text-black">{page.successTitle}</h2></div>
          <p className="mt-2 text-sm text-[#313131]">{page.successMessage}</p>
          <p className="mt-3 text-xs">Kode pendaftaran: <strong className="font-mono-tabular">{submitted.registrationCode}</strong></p>
        </div>
        <button type="button" onClick={() => window.location.reload()} className="w-full rounded-md bg-[#B7195A] px-5 py-3 text-sm font-semibold text-white hover:bg-[#99164B] cursor-pointer">Kirim Respons Lainnya</button>
      </div>
    );
  }

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="p-5 sm:p-7 space-y-6">
      {generalError && <div role="alert" className="flex gap-2 rounded-md border border-red-600 bg-red-50 p-4 text-sm text-red-700"><AlertCircle className="h-4 w-4 shrink-0 mt-0.5" /><span>{generalError}</span></div>}
      {activeFields.map((field, index) => field.type === 'content' ? (
        <section key={field.id} className="border-t border-[#F2CACA] pt-5 first:border-0 first:pt-0"><h2 className="text-lg font-semibold text-black">{field.label}</h2>{field.content && <p className="mt-1 text-sm text-[#3B3B3B]">{field.content}</p>}</section>
      ) : (
        <FieldControl key={field.id} field={field} index={index + 1} value={answers[field.id]} file={files[field.id]} error={errors[field.id]} onChange={(value) => setAnswer(field.id, value)} onFile={(file) => setFiles((current) => ({ ...current, [field.id]: file }))} />
      ))}

      {schema.rules.filter((rule) => rule.presentation === 'progress').map((rule) => {
        const total = ruleTotals[rule.id] || 0;
        const percent = Math.min(100, Math.round(total / rule.minimum * 100));
        const eligible = total >= rule.minimum;
        return (
          <div key={rule.id} className="rounded-lg border border-[#F2CACA] bg-[#FDF2F2] p-4 space-y-2" aria-live="polite">
            <div className="flex justify-between gap-3 text-xs"><strong>{rule.label}</strong><span className="font-mono-tabular">{total.toLocaleString('id-ID')} / {rule.minimum.toLocaleString('id-ID')}</span></div>
            <div className="h-2 overflow-hidden rounded-full bg-white border border-[#F2CACA]"><div className={`h-full ${eligible ? 'bg-[#B7195A]' : 'bg-[#F48FB1]'}`} style={{ width: `${percent}%` }} /></div>
            <p className={`text-xs ${eligible ? 'text-green-700' : 'text-[#3B3B3B]'}`}>{eligible ? 'Syarat minimum terpenuhi.' : rule.failureMessage}</p>
            {errors[`rule:${rule.id}`] && <p className="text-xs text-red-700">{errors[`rule:${rule.id}`]}</p>}
          </div>
        );
      })}

      <label className="flex items-start gap-3 rounded-lg border border-[#F2CACA] bg-[#FDF2F2] p-4 cursor-pointer">
        <input type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} className="mt-0.5 h-4 w-4 accent-[#B7195A]" />
        <span className="text-xs leading-relaxed text-[#313131]">{page.consentText}</span>
      </label>
      <button type="submit" disabled={submitting} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-md bg-[#B7195A] px-6 py-3 text-sm font-semibold text-white hover:bg-[#99164B] disabled:opacity-50 cursor-pointer">
        <span>{submitting ? 'Mengirim…' : page.submitLabel}</span><ArrowRight className="h-4 w-4" />
      </button>
    </form>
  );
}

function FieldControl({ field, index, value, file, error, onChange, onFile }: {
  field: FormField; index: number; value: unknown; file?: File; error?: string;
  onChange: (value: unknown) => void; onFile: (file: File) => void;
}) {
  const id = `field-${field.id}`;
  const describedBy = [field.helpText ? `${id}-help` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ') || undefined;
  const base = 'w-full min-h-11 rounded-md border border-[#D9B8C3] bg-white px-3.5 py-2.5 text-sm text-black placeholder:text-[#6B5A60] focus:border-[#B7195A]';
  const common = { id, required: field.required, 'aria-invalid': !!error, 'aria-describedby': describedBy };
  const label = <label htmlFor={id} className="block text-sm font-semibold text-black">{index}. {field.label}{field.required && <span className="text-[#B7195A]"> *</span>}</label>;
  let control: React.ReactNode;
  if (field.type === 'long_text') control = <textarea {...common} rows={4} value={String(value || '')} onChange={(e) => onChange(e.target.value)} placeholder={field.placeholder} className={base} />;
  else if (field.type === 'number') control = <input {...common} type="number" value={String(value ?? '')} onChange={(e) => onChange(e.target.value)} min={field.validation?.min} max={field.validation?.max} placeholder={field.placeholder} className={base} />;
  else if (field.type === 'select') control = <select {...common} value={String(value || '')} onChange={(e) => onChange(e.target.value)} className={base}><option value="">Pilih jawaban</option>{field.options?.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}</select>;
  else if (field.type === 'radio' || field.type === 'checkbox_group') {
    const selected = field.type === 'checkbox_group' && Array.isArray(value) ? value.map(String) : [];
    control = <fieldset aria-describedby={describedBy} aria-invalid={!!error} className="space-y-2"><legend className="sr-only">{field.label}</legend>{field.options?.map((option) => <label key={option.id} className="flex items-center gap-2 rounded-md border border-[#F2CACA] bg-white p-3 text-sm cursor-pointer"><input type={field.type === 'radio' ? 'radio' : 'checkbox'} name={id} value={option.id} checked={field.type === 'radio' ? value === option.id : selected.includes(option.id)} onChange={(e) => field.type === 'radio' ? onChange(option.id) : onChange(e.target.checked ? [...selected, option.id] : selected.filter((id) => id !== option.id))} /><span>{option.label}</span></label>)}</fieldset>;
  } else if (field.type === 'file') {
    const accept = field.validation?.allowedFileTypes?.includes('pdf') ? 'image/png,image/jpeg,image/webp,application/pdf' : 'image/png,image/jpeg,image/webp';
    control = <label htmlFor={id} className="flex cursor-pointer items-center gap-3 rounded-lg border-2 border-dashed border-[#D88AA5] bg-[#FDF2F2] p-4 hover:border-[#B7195A]"><Upload className="h-5 w-5 text-[#B7195A]" /><span className="text-sm">{file ? file.name : 'Pilih file untuk diunggah'}</span><input {...common} type="file" accept={accept} className="sr-only" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} /></label>;
  } else {
    const type = field.type === 'short_text' ? 'text' : field.type === 'phone' ? 'tel' : field.type;
    control = <input {...common} type={type} value={String(value || '')} onChange={(e) => onChange(e.target.value)} placeholder={field.placeholder} className={base} />;
  }
  return <div className="space-y-2">{label}{field.helpText && <p id={`${id}-help`} className="text-xs text-[#3B3B3B]">{field.helpText}</p>}{control}{error && <p id={`${id}-error`} className="text-xs text-red-700">{error}</p>}</div>;
}

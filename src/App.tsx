import React, { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { PublicFormPayload } from './types';
import { DynamicForm } from './components/DynamicForm';
import { AdminPanel } from './components/AdminPanel';

const isAdminPath = () => typeof window !== 'undefined' && (window.location.pathname.startsWith('/admin') || new URLSearchParams(window.location.search).has('admin'));

export default function App() {
  const [adminRoute, setAdminRoute] = useState(isAdminPath);
  const [adminAuthed, setAdminAuthed] = useState<boolean | null>(null);
  const [payload, setPayload] = useState<PublicFormPayload | null>(null);
  const [loadError, setLoadError] = useState('');

  const loadPublic = () => fetch('/api/form').then(async (response) => {
    if (!response.ok) throw new Error('Form tidak dapat dimuat.');
    setPayload(await response.json());
  }).catch((error) => setLoadError(error.message));

  useEffect(() => {
    const sync = () => setAdminRoute(isAdminPath());
    window.addEventListener('popstate', sync);
    if (adminRoute) fetch('/api/admin/session').then((response) => response.json()).then((data) => setAdminAuthed(!!data.authenticated)).catch(() => setAdminAuthed(false));
    else void loadPublic();
    return () => window.removeEventListener('popstate', sync);
  }, [adminRoute]);

  const goPublic = () => { window.history.pushState({}, '', '/'); setAdminRoute(false); setPayload(null); };
  if (adminRoute) {
    if (adminAuthed === null) return <div className="grid min-h-screen place-items-center bg-[#FDF2F2] text-sm">Memuat…</div>;
    if (!adminAuthed) return <AdminLogin onSuccess={() => setAdminAuthed(true)} />;
    return <AdminPanel onLogout={async () => { await fetch('/api/admin/logout', { method: 'POST' }); setAdminAuthed(false); }} onPublic={goPublic} />;
  }

  if (loadError) return <div className="grid min-h-screen place-items-center bg-[#FDF2F2] p-6 text-center"><div><h1 className="text-xl font-semibold">Form tidak tersedia</h1><p className="mt-2 text-sm">{loadError}</p></div></div>;
  if (!payload) return <div className="grid min-h-screen place-items-center bg-[#FDF2F2] text-sm">Memuat formulir…</div>;
  const page = payload.page;
  return (
    <div className="min-h-screen bg-[#FDF2F2] text-[#313131]">
      <header className="border-b border-[#E7CCD5] bg-[#FDF2F2]"><div className="mx-auto flex w-full max-w-[680px] items-center justify-between gap-4 px-4 py-4 sm:px-6"><strong className="font-serif-display text-2xl tracking-wider text-black">JASEU</strong>{page.socialMedia.length > 0 && <nav aria-label="Social media JASEU" className="hidden flex-wrap justify-end gap-2 sm:flex">{page.socialMedia.map((social) => <a key={social.id} href={social.url} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center rounded-md border border-[#D9B8C3] bg-white px-3 py-2 text-xs font-semibold text-black hover:bg-[#FCE4EB]">{social.name} {social.username}<ExternalLink className="ml-1 h-3.5 w-3.5" /></a>)}</nav>}</div></header>
      <main className="px-4 py-7 sm:px-6 sm:py-10"><div className="mx-auto max-w-[680px] overflow-hidden rounded-xl border border-[#E2C7D0] bg-white shadow-sm">
        {page.bannerUrl && <div className="relative h-60 overflow-hidden bg-[#FDF5F8]"><img src={page.bannerUrl} alt={page.bannerAlt} className="h-full w-full object-cover" style={{ objectPosition: `${page.focalX}% ${page.focalY}%` }} /><div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/75 via-black/15 to-transparent p-5 text-white"><p className="text-[11px] font-semibold text-[#FBDDE7]">{page.eyebrow}</p><h1 className="font-serif-display text-2xl font-semibold">{page.title}</h1></div></div>}
        <section className="border-b border-[#E7CCD5] bg-[#FDF5F8] p-5 sm:p-7">{!page.bannerUrl && <><p className="text-xs font-semibold text-[#B7195A]">{page.eyebrow}</p><h1 className="mt-1 text-3xl font-semibold text-black">{page.title}</h1></>}<p className="mt-2 text-sm leading-relaxed text-[#4D3C43]">{page.description}</p><div className="mt-2 flex items-start justify-between gap-3 text-xs text-[#78626B]"><span>Form version {payload.versionNumber}</span>{page.socialMedia.length > 0 && <nav aria-label="Social media JASEU" className="flex flex-wrap justify-end gap-x-3 gap-y-1 sm:hidden">{page.socialMedia.map((social) => <a key={social.id} href={social.url} target="_blank" rel="noreferrer" className="font-semibold text-[#B7195A] underline">{social.name} {social.username}</a>)}</nav>}</div></section>
        <DynamicForm payload={payload} />
      </div></main>
      <footer className="border-t border-[#E7CCD5] bg-[#FDF5F8] py-5 text-center text-xs text-[#65545B]"><strong className="font-serif-display text-black">JASEU</strong><span className="mx-2">·</span><span>{page.title}</span></footer>
    </div>
  );
}

function AdminLogin({ onSuccess }: { onSuccess: () => void }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const submit = async (event: React.FormEvent) => { event.preventDefault(); setError(''); const response = await fetch('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) }); const data = await response.json().catch(() => ({})); if (!response.ok) setError(data.error || 'Login gagal.'); else onSuccess(); };
  return <main className="grid min-h-screen place-items-center bg-[#FDF2F2] px-4"><form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-xl border border-[#E2C7D0] bg-white p-6"><div><p className="text-xs font-semibold text-[#B7195A]">ADMIN ACCESS</p><h1 className="font-serif-display text-2xl font-semibold text-black">JASEU Admin</h1></div><label className="block text-sm font-semibold">Password<input type="password" autoFocus value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1 min-h-11 w-full rounded-md border border-[#D9B8C3] px-3" /></label>{error && <p role="alert" className="text-sm text-red-700">{error}</p>}<button type="submit" className="w-full rounded-md bg-[#B7195A] px-4 py-3 text-sm font-semibold text-white hover:bg-[#99164B] cursor-pointer">Masuk</button><a href="/" className="block text-center text-xs text-[#65545B] underline">Kembali ke form</a></form></main>;
}

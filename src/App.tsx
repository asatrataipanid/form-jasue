import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Camera,
  CheckCircle2,
  ExternalLink,
  Upload,
} from 'lucide-react';
import { CampaignConfig, KolRegistration } from './types';
import { GFormSyncSection } from './components/GFormSyncModal';
import { SubmissionsSection } from './components/SubmissionsSection';

const HERO_IMAGE_PATH = '/assets/aistudio/IMG_6249_b4901792.JPEG';
const MIN_FOLLOWERS_REQUIRED = 3000;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

function isDedicatedAdminRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const pathname = window.location.pathname.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  const hash = window.location.hash.toLowerCase();
  return (
    pathname === '/admin' ||
    pathname.startsWith('/admin/') ||
    params.get('panel') === 'admin' ||
    params.get('admin') === 'true' ||
    params.get('admin') === '1' ||
    params.has('admin') ||
    hash === '#admin' ||
    hash.startsWith('#/admin')
  );
}

export default function App() {
  const [registrations, setRegistrations] = useState<KolRegistration[]>([]);
  const [config, setConfig] = useState<CampaignConfig>({
    externalGFormUrl: '',
    officialIgHandle: '@jaseu.id',
    officialWebsiteUrl: 'https://jaseu.co.id/',
    minFollowersRequirement: MIN_FOLLOWERS_REQUIRED,
  });

  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(isDedicatedAdminRoute);
  const [heroImgError, setHeroImgError] = useState(false);
  const logoClickCountRef = useRef<{ count: number; timer: number | null }>({
    count: 0,
    timer: null,
  });

  const handleSecretLogoClick = () => {
    logoClickCountRef.current.count += 1;
    if (logoClickCountRef.current.timer) {
      window.clearTimeout(logoClickCountRef.current.timer);
    }
    if (logoClickCountRef.current.count >= 3) {
      logoClickCountRef.current.count = 0;
      window.location.hash = 'admin';
      setIsAdminRoute(true);
      return;
    }
    logoClickCountRef.current.timer = window.setTimeout(() => {
      logoClickCountRef.current.count = 0;
    }, 900);
  };

  // Applicant Form Fields:
  // 1. NAMA
  // 2. Username IG + Followers IG
  // 3. Username TikTok + Followers TikTok (Minimal 3.000 across IG/TikTok)
  // 4. Bukti follow IG JASEU (screenshot)
  const [fullName, setFullName] = useState('');
  const [igUsername, setIgUsername] = useState('');
  const [igFollowers, setIgFollowers] = useState<string>('');
  const [tiktokUsername, setTiktokUsername] = useState('');
  const [tiktokFollowers, setTiktokFollowers] = useState<string>('');
  const [followProofPreview, setFollowProofPreview] = useState<string>('');
  const [followProofFile, setFollowProofFile] = useState<File | null>(null);
  const [adminAuthed, setAdminAuthed] = useState<boolean | null>(null);
  const [adminPassword, setAdminPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [followProofFileName, setFollowProofFileName] = useState<string>('');
  const [agreedTerms, setAgreedTerms] = useState<boolean>(false);

  // Form submission & feedback states
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedRecord, setSubmittedRecord] = useState<KolRegistration | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const parsedIg = Math.max(0, parseInt(igFollowers.replace(/\D/g, ''), 10) || 0);
  const parsedTiktok = Math.max(0, parseInt(tiktokFollowers.replace(/\D/g, ''), 10) || 0);
  const combinedFollowers = parsedIg + parsedTiktok;
  const isFollowerEligible = combinedFollowers >= MIN_FOLLOWERS_REQUIRED;
  const followerProgressPercent = Math.min(
    100,
    Math.round((combinedFollowers / MIN_FOLLOWERS_REQUIRED) * 100)
  );

  useEffect(() => {
    const syncRoute = () => setIsAdminRoute(isDedicatedAdminRoute());
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  useEffect(() => {
    fetch('/api/config')
      .then((r) => r.json())
      .then((data) => {
        if (data.config) setConfig(data.config);
      })
      .catch(() => {});
  }, []);

  const loadAdminData = async () => {
    try {
      const res = await fetch('/api/admin/registrations');
      if (res.status === 401) {
        setAdminAuthed(false);
        return;
      }
      const data = await res.json();
      if (Array.isArray(data.registrations)) setRegistrations(data.registrations);
      if (data.config) setConfig(data.config);
      setAdminAuthed(true);
    } catch {
      setAdminAuthed(false);
    }
  };

  useEffect(() => {
    if (isAdminRoute) loadAdminData();
  }, [isAdminRoute]);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: adminPassword }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setLoginError(data.error || 'Login gagal.');
      return;
    }
    setAdminPassword('');
    await loadAdminData();
  };

  const handleAdminLogout = async () => {
    await fetch('/api/admin/logout', { method: 'POST' });
    setRegistrations([]);
    setAdminAuthed(false);
  };

  const handleScreenshotFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setErrorMsg('Harap unggah screenshot berformat PNG, JPG, atau WEBP.');
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setErrorMsg('Ukuran screenshot maksimal 5 MB.');
      return;
    }

    setErrorMsg(null);
    if (followProofPreview) URL.revokeObjectURL(followProofPreview);
    setFollowProofFile(file);
    setFollowProofFileName(file.name);
    setFollowProofPreview(URL.createObjectURL(file));
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (fullName.trim().length < 2) {
      setErrorMsg('Mohon isi Nama Lengkap Anda.');
      return;
    }
    if (!igUsername.trim()) {
      setErrorMsg('Mohon isi Username Instagram Anda (contoh: @username).');
      return;
    }
    if (!tiktokUsername.trim()) {
      setErrorMsg('Mohon isi Username TikTok Anda (contoh: @username).');
      return;
    }
    if (!isFollowerEligible) {
      setErrorMsg(
        `Persyaratan wajib JASEU HAIRGLOW AFFAIR adalah minimal 3.000 followers across IG/TikTok. Total followers Anda saat ini: ${combinedFollowers.toLocaleString('id-ID')}.`
      );
      return;
    }
    if (!followProofPreview) {
      setErrorMsg(
        'Mohon unggah screenshot bukti bahwa Anda sudah follow Instagram resmi JASEU.'
      );
      return;
    }
    if (!agreedTerms) {
      setErrorMsg(
        'Mohon centang konfirmasi keaslian data dan kesediaan mengikuti campaign JASEU HAIRGLOW AFFAIR.'
      );
      return;
    }

    if (!followProofFile) {
      setErrorMsg('Mohon unggah screenshot bukti follow Instagram JASEU.');
      return;
    }

    setSubmitting(true);
    try {
      const form = new FormData();
      form.append('fullName', fullName.trim());
      form.append('igUsername', igUsername.trim());
      form.append('igFollowers', String(parsedIg));
      form.append('tiktokUsername', tiktokUsername.trim());
      form.append('tiktokFollowers', String(parsedTiktok));
      form.append('whatsapp', '-');
      form.append('city', 'Indonesia');
      form.append('contentNiche', 'KOL & Affiliate');
      form.append('followProof', followProofFile);

      const response = await fetch('/api/registrations', { method: 'POST', body: form });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setErrorMsg(data.error || 'Terjadi kesalahan saat mengirim pendaftaran.');
        return;
      }
      if (data.registration) setSubmittedRecord(data.registration);
    } catch {
      setErrorMsg('Koneksi bermasalah. Pendaftaran belum terkirim, silakan coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetForm = () => {
    setSubmittedRecord(null);
    setFullName('');
    setIgUsername('');
    setIgFollowers('');
    setTiktokUsername('');
    setTiktokFollowers('');
    if (followProofPreview) URL.revokeObjectURL(followProofPreview);
    setFollowProofPreview('');
    setFollowProofFile(null);
    setFollowProofFileName('');
    setAgreedTerms(false);
    setErrorMsg(null);
  };

  const handleUpdateStatus = async (id: string, status: KolRegistration['status']) => {
    setRegistrations((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status } : item))
    );
    try {
      await fetch(`/api/admin/registrations/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
    } catch {
      // Ignore network error
    }
  };

  const handleDeleteRegistration = async (id: string) => {
    setRegistrations((prev) => prev.filter((item) => item.id !== id));
    try {
      await fetch(`/api/admin/registrations/${id}`, { method: 'DELETE' });
    } catch {
      // Ignore network error
    }
  };

  const handleSyncSheets = async (): Promise<{ synced: number; error?: string }> => {
    const res = await fetch('/api/admin/sheets/sync', { method: 'POST' });
    if (res.status === 401) {
      setAdminAuthed(false);
      return { synced: 0, error: 'Sesi habis, silakan login ulang.' };
    }
    const data = await res.json();
    if (Array.isArray(data.registrations)) setRegistrations(data.registrations);
    return { synced: data.synced ?? 0, error: data.error };
  };

  const handleSaveConfig = async (partial: Partial<CampaignConfig>) => {
    const updated = { ...config, ...partial };
    setConfig(updated);
    try {
      const res = await fetch('/api/admin/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(partial),
      });
      const data = await res.json();
      if (data.config) setConfig(data.config);
    } catch {
      // Keep local update
    }
  };

  if (isAdminRoute && adminAuthed !== true) {
    return (
      <div className="min-h-screen bg-[#FDF2F2] text-[#313131] flex items-center justify-center px-4">
        {adminAuthed === null ? (
          <p className="text-sm">Memuat…</p>
        ) : (
          <form
            onSubmit={handleAdminLogin}
            className="w-full max-w-sm bg-white border border-[#F2CACA] rounded-2xl p-6 space-y-4"
          >
            <h1 className="text-xl font-bold font-serif-display text-[#000000]">JASEU Admin</h1>
            <input
              type="password"
              autoFocus
              value={adminPassword}
              onChange={(e) => setAdminPassword(e.target.value)}
              placeholder="Password admin"
              className="w-full px-3 py-2.5 rounded-xl border border-[#F2CACA] text-sm"
            />
            {loginError && <p className="text-xs text-red-600">{loginError}</p>}
            <button
              type="submit"
              className="w-full px-4 py-2.5 text-sm font-semibold text-white bg-[#F06292] hover:bg-[#EC407A] rounded-xl cursor-pointer"
            >
              Masuk
            </button>
          </form>
        )}
      </div>
    );
  }

  // Dedicated Separate Admin Panel Page (/?admin=true or /#admin)
  if (isAdminRoute) {
    return (
      <div className="min-h-screen bg-[#FDF2F2] text-[#313131] flex flex-col justify-between">
        <header className="sticky top-0 z-40 bg-[#FDF2F2]/95 backdrop-blur-sm border-b border-[#F2CACA]">
          <div className="max-w-[1160px] mx-auto flex items-center justify-between gap-8 px-4 sm:px-6 lg:px-8 py-4">
            <a
              href="#admin"
              className="text-xl sm:text-2xl font-bold tracking-wider text-[#000000] font-serif-display whitespace-nowrap shrink-0"
            >
              JASEU
            </a>

            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#313131]">
              <a
                href="#data-pendaftar"
                className="hover:text-[#EC407A] transition-colors whitespace-nowrap shrink-0"
              >
                Data Pendaftar
              </a>
              <a
                href="#link-gform"
                className="hover:text-[#EC407A] transition-colors whitespace-nowrap shrink-0"
              >
                Link Form &amp; GForm Sync
              </a>
            </nav>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleAdminLogout}
                className="px-4 py-2 text-xs font-semibold text-[#000000] bg-white border border-[#F2CACA] hover:bg-[#FFE2D8] rounded-xl transition-colors cursor-pointer"
              >
                Logout
              </button>
              <button
                type="button"
                onClick={() => {
                  window.history.pushState({}, '', '/');
                  setIsAdminRoute(false);
                }}
                className="px-4 py-2 text-xs font-semibold text-[#FFFFFF] bg-[#F06292] hover:bg-[#EC407A] rounded-xl transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Lihat Form Pendaftar</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1">
          <SubmissionsSection
            registrations={registrations}
            onUpdateStatus={handleUpdateStatus}
            onDelete={handleDeleteRegistration}
            onSyncSheets={handleSyncSheets}
          />
          <GFormSyncSection
            config={config}
            onSaveConfig={handleSaveConfig}
            onSwitchToCleanFormMode={() => {
              window.history.pushState({}, '', '/');
              setIsAdminRoute(false);
            }}
          />
        </main>

        <footer className="border-t border-[#F2CACA] bg-[#FDF5F8] py-6">
          <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 text-xs text-[#3B3B3B]">
            <div>
              <span className="font-serif-display font-bold text-[#000000]">JASEU</span>
              <span className="mx-2" aria-hidden="true">
                ·
              </span>
              <span>JASEU HAIRGLOW AFFAIR — Admin Panel</span>
            </div>
            <a
              href="https://jaseu.co.id/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#EC407A] transition-colors"
            >
              jaseu.co.id
            </a>
          </div>
        </footer>
      </div>
    );
  }

  // Default Route (/): Strictly Pure Form-Only View for Applicants (Zero Admin Links/Buttons)
  return (
    <div className="min-h-screen bg-[#FDF2F2] text-[#313131] flex flex-col justify-between">
      <header className="bg-[#FDF2F2]/95 backdrop-blur-sm border-b border-[#F2CACA]">
        <div className="max-w-[640px] mx-auto flex items-center justify-between gap-4 px-4 sm:px-6 py-4">
          <span
            onClick={handleSecretLogoClick}
            className="text-xl sm:text-2xl font-bold tracking-wider text-[#000000] font-serif-display whitespace-nowrap shrink-0 select-none"
          >
            JASEU
          </span>

          <a
            href={`https://instagram.com/${config.officialIgHandle.replace(/^@/, '')}`}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 text-xs font-semibold text-[#000000] bg-[#FFFFFF] hover:bg-[#FFE2D8] border border-[#F2CACA] rounded-xl transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <span>Follow {config.officialIgHandle}</span>
            <ExternalLink className="w-3.5 h-3.5 text-[#EC407A]" />
          </a>
        </div>
      </header>

      <main className="flex-1 py-6 sm:py-10 px-4 sm:px-6">
        <div className="max-w-[640px] mx-auto">
          <div className="bg-[#FFFFFF] border border-[#F2CACA] rounded-2xl overflow-hidden shadow-xs">
            {/* Top Branded Accent Bar */}
            <div className="h-3 bg-gradient-to-r from-[#F48FB1] via-[#F06292] to-[#EC407A]" />

            {/* Compact Campaign Cover Image Banner */}
            {!heroImgError && (
              <div className="relative h-56 sm:h-68 w-full overflow-hidden border-b border-[#F2CACA] bg-[#FDF5F8]">
                <img
                  src={HERO_IMAGE_PATH}
                  alt="JASEU Hairglow Affair"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgError(true)}
                  className="w-full h-full object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent flex flex-col justify-end p-5 text-[#FFFFFF]">
                  <p className="text-[11px] font-medium text-[#FFE2D8]">
                    JASEU Official Campaign · jaseu.co.id
                  </p>
                  <h1 className="text-xl sm:text-2xl font-serif-display font-semibold tracking-tight">
                    JASEU HAIRGLOW AFFAIR
                  </h1>
                </div>
              </div>
            )}

            {/* Form Title & Qualification Notice */}
            <div className="p-5 sm:p-7 border-b border-[#F2CACA] bg-[#FDF5F8]">
              <p className="text-xs font-semibold text-[#EC407A] mb-1">
                FORM PENDAFTARAN KOL &amp; AFFILIATE
              </p>
              {heroImgError && (
                <h1 className="text-2xl sm:text-3xl font-semibold text-[#000000] tracking-tight mb-2">
                  JASEU HAIRGLOW AFFAIR
                </h1>
              )}
              <p className="text-xs sm:text-sm text-[#3B3B3B] leading-relaxed">
                Lengkapi formulir pendaftaran di bawah ini. Persyaratan wajib memiliki{' '}
                <strong className="text-[#000000]">
                  minimal 3.000 followers across IG/TikTok
                </strong>{' '}
                dan melampirkan bukti screenshot sudah follow Instagram{' '}
                <strong className="text-[#000000]">{config.officialIgHandle}</strong>.
              </p>
            </div>

            {submittedRecord ? (
              /* Confirmation Receipt for Applicant */
              <div className="p-6 sm:p-8 space-y-6">
                <div className="p-5 rounded-2xl bg-[#FDF2F2] border border-[#F48FB1] space-y-3">
                  <div className="flex items-center gap-2.5 text-[#EC407A]">
                    <CheckCircle2 className="w-6 h-6 shrink-0" />
                    <h2 className="text-lg font-semibold text-[#000000]">
                      Pendaftaran Berhasil Terkirim!
                    </h2>
                  </div>
                  <p className="text-xs sm:text-sm text-[#313131] leading-relaxed">
                    Terima kasih, <strong>{submittedRecord.fullName}</strong>. Data pendaftaran Anda
                    untuk <strong>JASEU HAIRGLOW AFFAIR</strong> telah kami terima.
                  </p>
                  <div className="pt-2 flex flex-wrap items-center gap-3 text-xs">
                    <span>
                      Kode Pendaftaran:{' '}
                      <strong className="font-mono-tabular text-[#000000]">
                        {submittedRecord.registrationCode}
                      </strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Total Followers:{' '}
                      <strong className="font-mono-tabular text-[#EC407A]">
                        {submittedRecord.totalFollowers.toLocaleString('id-ID')}
                      </strong>
                    </span>
                  </div>
                </div>

                <div className="bg-[#FDF5F8] border border-[#F2CACA] rounded-xl p-4 sm:p-5 space-y-2.5 text-xs sm:text-sm">
                  <div className="flex justify-between py-1.5 border-b border-[#F2CACA]/60">
                    <span className="text-[#3B3B3B]">Nama</span>
                    <span className="font-semibold text-[#000000]">{submittedRecord.fullName}</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-[#F2CACA]/60">
                    <span className="text-[#3B3B3B]">Username IG</span>
                    <span className="font-medium text-[#000000]">
                      {submittedRecord.igUsername} (
                      <span className="font-mono-tabular">
                        {submittedRecord.igFollowers.toLocaleString('id-ID')}
                      </span>
                      )
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-[#F2CACA]/60">
                    <span className="text-[#3B3B3B]">Username TikTok</span>
                    <span className="font-medium text-[#000000]">
                      {submittedRecord.tiktokUsername} (
                      <span className="font-mono-tabular">
                        {submittedRecord.tiktokFollowers.toLocaleString('id-ID')}
                      </span>
                      )
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-[#3B3B3B]">Bukti Follow IG JASEU</span>
                    <span className="font-mono-tabular text-xs text-[#EC407A] truncate max-w-[200px]">
                      {submittedRecord.followProofFileName} ✓
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleResetForm}
                  className="w-full py-3.5 px-5 bg-[#F06292] hover:bg-[#EC407A] text-[#FFFFFF] text-xs sm:text-sm font-semibold rounded-xl transition-colors cursor-pointer min-h-[44px]"
                >
                  Kirim Respons Lainnya
                </button>
              </div>
            ) : (
              /* Pure Applicant Form */
              <form onSubmit={handleSubmitForm} className="p-5 sm:p-7 space-y-6" noValidate>
                {errorMsg && (
                  <div
                    role="alert"
                    className="p-4 rounded-xl bg-[#FDF2F2] border border-[#cf2e2e] text-[#cf2e2e] text-xs sm:text-sm flex items-start gap-2.5"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {/* 1. NAMA */}
                <div className="space-y-2">
                  <label
                    htmlFor="kol-full-name"
                    className="block text-sm font-semibold text-[#000000]"
                  >
                    1. Nama Lengkap <span className="text-[#EC407A]">*</span>
                  </label>
                  <input
                    id="kol-full-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Masukkan nama lengkap Anda"
                    className="w-full bg-[#FDF2F2] border border-[#F2CACA] focus:bg-[#FFFFFF] rounded-xl px-4 py-3 text-sm text-[#000000] placeholder:text-[#3B3B3B]/50 transition-colors min-h-[44px]"
                  />
                </div>

                {/* 2. USERNAME IG & FOLLOWERS */}
                <div className="p-4 sm:p-5 rounded-xl bg-[#FDF5F8] border border-[#F2CACA] space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                    <div className="sm:col-span-7 space-y-1.5">
                      <label
                        htmlFor="kol-ig-username"
                        className="block text-sm font-semibold text-[#000000]"
                      >
                        2. Username Instagram <span className="text-[#EC407A]">*</span>
                      </label>
                      <input
                        id="kol-ig-username"
                        type="text"
                        required
                        value={igUsername}
                        onChange={(e) => setIgUsername(e.target.value)}
                        placeholder="@username_ig"
                        className="w-full bg-[#FFFFFF] border border-[#F2CACA] rounded-xl px-3.5 py-2.5 text-sm text-[#000000] placeholder:text-[#3B3B3B]/50 min-h-[44px]"
                      />
                    </div>

                    <div className="sm:col-span-5 space-y-1.5">
                      <label
                        htmlFor="kol-ig-followers"
                        className="block text-sm font-semibold text-[#000000]"
                      >
                        Followers IG <span className="text-[#EC407A]">*</span>
                      </label>
                      <input
                        id="kol-ig-followers"
                        type="number"
                        min={0}
                        inputMode="numeric"
                        required
                        value={igFollowers}
                        onChange={(e) => setIgFollowers(e.target.value)}
                        placeholder="Contoh: 3500"
                        className="w-full bg-[#FFFFFF] border border-[#F2CACA] rounded-xl px-3.5 py-2.5 text-sm font-mono-tabular text-[#000000] placeholder:text-[#3B3B3B]/50 min-h-[44px]"
                      />
                    </div>
                  </div>
                </div>

                {/* 3. USERNAME TIKTOK & FOLLOWERS */}
                <div className="p-4 sm:p-5 rounded-xl bg-[#FDF5F8] border border-[#F2CACA] space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                    <div className="sm:col-span-7 space-y-1.5">
                      <label
                        htmlFor="kol-tiktok-username"
                        className="block text-sm font-semibold text-[#000000]"
                      >
                        3. Username TikTok <span className="text-[#EC407A]">*</span>
                      </label>
                      <input
                        id="kol-tiktok-username"
                        type="text"
                        required
                        value={tiktokUsername}
                        onChange={(e) => setTiktokUsername(e.target.value)}
                        placeholder="@username_tiktok"
                        className="w-full bg-[#FFFFFF] border border-[#F2CACA] rounded-xl px-3.5 py-2.5 text-sm text-[#000000] placeholder:text-[#3B3B3B]/50 min-h-[44px]"
                      />
                    </div>

                    <div className="sm:col-span-5 space-y-1.5">
                      <label
                        htmlFor="kol-tiktok-followers"
                        className="block text-sm font-semibold text-[#000000]"
                      >
                        Followers TikTok <span className="text-[#EC407A]">*</span>
                      </label>
                      <input
                        id="kol-tiktok-followers"
                        type="number"
                        min={0}
                        inputMode="numeric"
                        required
                        value={tiktokFollowers}
                        onChange={(e) => setTiktokFollowers(e.target.value)}
                        placeholder="Contoh: 2500"
                        className="w-full bg-[#FFFFFF] border border-[#F2CACA] rounded-xl px-3.5 py-2.5 text-sm font-mono-tabular text-[#000000] placeholder:text-[#3B3B3B]/50 min-h-[44px]"
                      />
                    </div>
                  </div>
                </div>

                {/* Total Followers Qualification Status (Min. 3.000 across IG/TikTok) */}
                <div className="p-4 rounded-xl bg-[#FDF2F2] border border-[#F2CACA] space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#000000]">
                      Total Followers (IG + TikTok)
                    </span>
                    <span className="font-mono-tabular font-semibold text-sm text-[#000000]">
                      {combinedFollowers.toLocaleString('id-ID')} /{' '}
                      {MIN_FOLLOWERS_REQUIRED.toLocaleString('id-ID')} Min.
                    </span>
                  </div>

                  <div className="w-full h-2 bg-[#FFFFFF] rounded-full overflow-hidden border border-[#F2CACA]">
                    <div
                      className={`h-full transition-transform duration-150 origin-left ${
                        isFollowerEligible ? 'bg-[#EC407A]' : 'bg-[#F48FB1]'
                      }`}
                      style={{
                        transform: `scaleX(${followerProgressPercent / 100})`,
                      }}
                    />
                  </div>

                  <div className="text-xs">
                    {isFollowerEligible ? (
                      <span className="text-[#EC407A] font-medium flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Memenuhi syarat minimal 3.000 followers across IG/TikTok</span>
                      </span>
                    ) : (
                      <span className="text-[#3B3B3B]">
                        Persyaratan minimal adalah{' '}
                        <strong className="font-mono-tabular text-[#000000]">3.000</strong>{' '}
                        followers gabungan across Instagram &amp; TikTok.
                      </span>
                    )}
                  </div>
                </div>

                {/* 4. BUKTI FOLLOW IG JASEU (SCREENSHOT) */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="block text-sm font-semibold text-[#000000]">
                      4. Bukti Follow IG JASEU (Screenshot){' '}
                      <span className="text-[#EC407A]">*</span>
                    </label>
                    <a
                      href={`https://instagram.com/${config.officialIgHandle.replace(/^@/, '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-semibold text-[#EC407A] hover:underline flex items-center gap-1"
                    >
                      <span>Buka IG {config.officialIgHandle}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  <p className="text-xs text-[#3B3B3B]">
                    Unggah screenshot bukti sudah follow akun Instagram resmi{' '}
                    <strong>{config.officialIgHandle}</strong>.
                  </p>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleScreenshotFileChange}
                    className="hidden"
                  />

                  {!followProofPreview ? (
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      className="border-2 border-dashed border-[#F48FB1] hover:border-[#EC407A] bg-[#FDF2F2]/70 hover:bg-[#FDF2F2] rounded-2xl p-6 text-center space-y-3 transition-colors cursor-pointer"
                    >
                      <div className="w-11 h-11 rounded-full bg-[#FFFFFF] border border-[#F2CACA] mx-auto flex items-center justify-center text-[#EC407A]">
                        <Upload className="w-5 h-5" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-[#000000]">
                          Unggah Screenshot Bukti Follow IG JASEU
                        </p>
                        <p className="text-xs text-[#3B3B3B]">
                          Ketuk untuk memilih gambar dari galeri HP atau komputer (JPG, PNG, WEBP, maks. 5 MB)
                        </p>
                      </div>
                      <div className="pt-1 flex justify-center">
                        <span className="px-4 py-2.5 bg-[#F06292] hover:bg-[#EC407A] text-[#FFFFFF] text-xs font-semibold rounded-xl transition-colors inline-flex items-center gap-1.5 min-h-[40px]">
                          <Camera className="w-4 h-4" />
                          <span>Pilih File Screenshot</span>
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="p-4 rounded-2xl bg-[#FDF5F8] border border-[#F48FB1] flex flex-col sm:flex-row items-center justify-between gap-4">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <img
                          src={followProofPreview}
                          alt="Preview Bukti Follow IG JASEU"
                          referrerPolicy="no-referrer"
                          className="w-16 h-16 rounded-xl object-cover border border-[#F2CACA] bg-[#FFFFFF] shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#EC407A] flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>Screenshot Terlampir</span>
                          </div>
                          <div className="text-xs font-mono-tabular text-[#000000] truncate max-w-[220px] mt-0.5">
                            {followProofFileName}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-3.5 py-2 bg-[#FFFFFF] hover:bg-[#FFE2D8] border border-[#F2CACA] rounded-xl text-xs font-medium text-[#000000] cursor-pointer shrink-0"
                      >
                        Ganti Screenshot
                      </button>
                    </div>
                  )}
                </div>

                {/* Confirmation Checkbox */}
                <label className="flex items-start gap-3 p-3.5 rounded-xl bg-[#FDF2F2] border border-[#F2CACA] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={agreedTerms}
                    onChange={(e) => setAgreedTerms(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[#EC407A] rounded cursor-pointer shrink-0"
                  />
                  <span className="text-xs text-[#313131] leading-relaxed">
                    Saya memastikan data yang diisi benar, akun memiliki minimal 3.000 followers
                    across IG/TikTok, dan sudah follow Instagram <strong>JASEU</strong>.
                  </span>
                </label>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={submitting}
                  className={`w-full py-4 px-6 rounded-xl text-sm font-semibold text-[#FFFFFF] transition-colors flex items-center justify-center gap-2 cursor-pointer min-h-[48px] ${
                    agreedTerms && isFollowerEligible && followProofPreview
                      ? 'bg-[#F06292] hover:bg-[#EC407A]'
                      : 'bg-[#F48FB1] hover:bg-[#F06292]'
                  } disabled:opacity-50`}
                >
                  <span>
                    {submitting
                      ? 'Mengirim Pendaftaran...'
                      : 'Kirim Pendaftaran JASEU HAIRGLOW AFFAIR'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            )}
          </div>
        </div>
      </main>

      {/* Clean Footer — Zero Admin Buttons */}
      <footer className="border-t border-[#F2CACA] bg-[#FDF5F8] py-5">
        <div className="max-w-[640px] mx-auto px-4 sm:px-6 flex items-center justify-center text-xs text-[#3B3B3B]">
          <span className="font-serif-display font-bold text-[#000000]">JASEU</span>
          <span className="mx-2" aria-hidden="true">
            ·
          </span>
          <span>JASEU HAIRGLOW AFFAIR</span>
        </div>
      </footer>
    </div>
  );
}

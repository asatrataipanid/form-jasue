import React, { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  FileCode2,
  MessageSquareShare,
  QrCode,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { CampaignConfig, GOOGLE_APPS_SCRIPT_CODE, JASEU_PALETTE } from '../types';

interface GFormSyncSectionProps {
  config: CampaignConfig;
  onSaveConfig: (partial: Partial<CampaignConfig>) => Promise<void>;
  onSwitchToCleanFormMode: () => void;
}

export const GFormSyncSection: React.FC<GFormSyncSectionProps> = ({
  config,
  onSaveConfig,
  onSwitchToCleanFormMode,
}) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [externalGFormInput, setExternalGFormInput] = useState(config.externalGFormUrl || '');
  const [officialIgInput, setOfficialIgInput] = useState(config.officialIgHandle || '@jaseu.id');
  const [savingConfig, setSavingConfig] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);

  const baseAppUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const directFormShareUrl = `${baseAppUrl}/?form=jaseu-hairglow-affair`;
  const activeShareLink = externalGFormInput.trim() || directFormShareUrl;

  const whatsappBroadcastTemplate = `✨ *OPEN REGISTRATION: JASEU HAIRGLOW AFFAIR (KOL & AFFILIATE)* ✨

Halo Creators! *JASEU Official Haircare* (https://jaseu.co.id/) mengundang kamu untuk bergabung dalam campaign eksklusif *JASEU HAIRGLOW AFFAIR*.

*Persyaratan Kualifikasi:*
• Minimal *3.000 Followers* (akumulasi/gabungan across Instagram & TikTok)
• Wajib follow Instagram resmi *${officialIgInput}* (siapkan screenshot bukti follow)

*Data yang Diminta pada Form:*
1. Nama Lengkap
2. Username Instagram
3. Username TikTok
4. Jumlah Followers IG & TikTok (Min. 3.000)
5. Upload Screenshot Bukti Follow IG JASEU

👇 *Daftar langsung melalui Link Form Resmi di bawah ini:*
${activeShareLink}`;

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2200);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2200);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    setSaveSuccess(false);
    try {
      await onSaveConfig({
        externalGFormUrl: externalGFormInput.trim(),
        officialIgHandle: officialIgInput.trim() || '@jaseu.id',
      });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } finally {
      setSavingConfig(false);
    }
  };

  return (
    <section id="link-gform" className="py-12 sm:py-16 border-t border-[#F2CACA]">
      <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-8">
          <p className="text-xs font-medium text-[#EC407A] mb-2">
            Distribusi Link Pendaftaran · Web Form & Google Forms
          </p>
          <h2 className="text-2xl sm:text-3xl font-semibold text-[#000000] tracking-tight text-balance">
            Link Pendaftaran KOL & Generator Google Form Resmi
          </h2>
          <p className="mt-2 text-sm sm:text-base text-[#3B3B3B] leading-relaxed">
            Bagikan link form pendaftaran berdesain palet warna asli{' '}
            <a
              href="https://jaseu.co.id/"
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-[#F48FB1] hover:text-[#EC407A] transition-colors"
            >
              jaseu.co.id
            </a>{' '}
            yang siap dibuka di mobile & desktop, atau buat form langsung di Google Drive Anda (
            <span className="font-mono-tabular text-xs">docs.google.com/forms</span>) menggunakan
            script otomatis di bawah.
          </p>
        </div>

        {/* Shareable Link Primary Card */}
        <div className="bg-[#FFFFFF] border border-[#F2CACA] rounded-2xl p-5 sm:p-8 mb-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#3B3B3B]">
                  01. Link Form Langsung (Branded Mobile & Desktop Form)
                </span>
                <span className="text-xs text-[#EC407A] font-medium">
                  Aktif · Siap Dibagikan ke KOL
                </span>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <div className="flex-1 bg-[#FDF2F2] border border-[#F2CACA] rounded-xl px-4 py-3 font-mono-tabular text-xs sm:text-sm text-[#000000] truncate select-all">
                  {directFormShareUrl}
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(directFormShareUrl, 'direct-link')}
                  className="px-5 py-3 bg-[#F06292] hover:bg-[#EC407A] text-[#FFFFFF] text-xs sm:text-sm font-semibold rounded-xl transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
                >
                  {copiedKey === 'direct-link' ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Link Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>Salin Link Pendaftar</span>
                    </>
                  )}
                </button>
              </div>

              <div className="pt-2 space-y-1.5">
                <span className="block text-xs font-medium text-[#3B3B3B]">
                  Link Khusus Admin Panel (Simpan untuk Tim Internal JASEU):
                </span>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <div className="flex-1 bg-[#FDF5F8] border border-[#F2CACA] rounded-xl px-4 py-2.5 font-mono-tabular text-xs text-[#313131] truncate select-all">
                    {`${baseAppUrl}/?admin=true`}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(`${baseAppUrl}/?admin=true`, 'admin-link')}
                    className="px-4 py-2.5 bg-[#FFFFFF] hover:bg-[#FFE2D8] border border-[#F2CACA] text-[#000000] text-xs font-semibold rounded-xl transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
                  >
                    {copiedKey === 'admin-link' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#EC407A]" />
                        <span>Link Admin Tersalin</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-[#EC407A]" />
                        <span>Salin Link Admin</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={onSwitchToCleanFormMode}
                  className="px-4 py-2.5 bg-[#FDF5F8] hover:bg-[#FFE2D8] border border-[#F2CACA] text-[#313131] text-xs font-medium rounded-xl transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
                >
                  <Smartphone className="w-3.5 h-3.5 text-[#EC407A]" />
                  <span>Buka Mode Khusus Pendaftar (Tampilan Bersih)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowQrModal((prev) => !prev)}
                  className="px-4 py-2.5 bg-[#FDF5F8] hover:bg-[#FFE2D8] border border-[#F2CACA] text-[#313131] text-xs font-medium rounded-xl transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
                >
                  <QrCode className="w-3.5 h-3.5 text-[#EC407A]" />
                  <span>{showQrModal ? 'Sembunyikan QR Code' : 'Tampilkan QR Code Mobile'}</span>
                </button>
              </div>

              {showQrModal && (
                <div className="p-4 bg-[#FDF2F2] border border-[#F2CACA] rounded-xl flex flex-col sm:flex-row items-center gap-4">
                  <div className="w-28 h-28 bg-[#FFFFFF] p-2 rounded-lg border border-[#F2CACA] shrink-0 flex items-center justify-center">
                    {/* Crisp deterministic SVG QR-style visual for mobile share */}
                    <svg viewBox="0 0 100 100" className="w-full h-full text-[#000000]">
                      <rect width="100" height="100" fill="#FFFFFF" />
                      <rect x="8" y="8" width="26" height="26" fill="none" stroke="#000000" strokeWidth="4" />
                      <rect x="14" y="14" width="14" height="14" fill="#EC407A" />
                      <rect x="66" y="8" width="26" height="26" fill="none" stroke="#000000" strokeWidth="4" />
                      <rect x="72" y="14" width="14" height="14" fill="#000000" />
                      <rect x="8" y="66" width="26" height="26" fill="none" stroke="#000000" strokeWidth="4" />
                      <rect x="14" y="72" width="14" height="14" fill="#000000" />
                      <rect x="42" y="12" width="6" height="6" fill="#000000" />
                      <rect x="52" y="18" width="6" height="12" fill="#000000" />
                      <rect x="40" y="34" width="18" height="6" fill="#EC407A" />
                      <rect x="12" y="42" width="14" height="6" fill="#000000" />
                      <rect x="34" y="46" width="10" height="10" fill="#000000" />
                      <rect x="52" y="44" width="6" height="18" fill="#000000" />
                      <rect x="66" y="42" width="12" height="6" fill="#EC407A" />
                      <rect x="82" y="48" width="8" height="14" fill="#000000" />
                      <rect x="42" y="68" width="14" height="6" fill="#000000" />
                      <rect x="62" y="66" width="8" height="16" fill="#000000" />
                      <rect x="76" y="74" width="14" height="14" fill="#EC407A" />
                      <rect x="44" y="82" width="12" height="8" fill="#000000" />
                    </svg>
                  </div>
                  <div className="space-y-1 text-center sm:text-left">
                    <p className="text-sm font-semibold text-[#000000]">
                      JASEU HAIRGLOW AFFAIR — Mobile Pass
                    </p>
                    <p className="text-xs text-[#3B3B3B] leading-relaxed">
                      Bagikan link di atas pada bio Instagram, WhatsApp grup manajemen KOL, atau
                      tautan undangan eksklusif. Mendukung upload screenshot langsung dari galeri
                      HP (iOS & Android).
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Broadcast Template Box */}
            <div className="lg:col-span-5 bg-[#FDF5F8] border border-[#F2CACA] rounded-xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#000000]">
                  <MessageSquareShare className="w-4 h-4 text-[#EC407A]" />
                  <span>Template Broadcast Undangan KOL (WA / DM)</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(whatsappBroadcastTemplate, 'wa-broadcast')}
                  className="px-3 py-1.5 bg-[#FFFFFF] hover:bg-[#FFE2D8] border border-[#F2CACA] rounded-lg text-xs font-medium text-[#000000] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedKey === 'wa-broadcast' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#EC407A]" />
                      <span>Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-[#EC407A]" />
                      <span>Salin Pesan</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="text-xs text-[#313131] whitespace-pre-wrap font-sans bg-[#FFFFFF] border border-[#F2CFCF] rounded-lg p-3 max-h-44 overflow-y-auto leading-relaxed">
                {whatsappBroadcastTemplate}
              </pre>
            </div>
          </div>
        </div>

        {/* 2-Column Split: Google Forms Auto-Generator + Link External GForm */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left: 1-Click Google Forms Auto-Creator */}
          <div className="lg:col-span-7 bg-[#FFFFFF] border border-[#F2CACA] rounded-2xl p-5 sm:p-7 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#EC407A]">
                  02. Buat Link docs.google.com/forms Otomatis di Google Drive Anda
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(GOOGLE_APPS_SCRIPT_CODE, 'apps-script')}
                  className="px-3.5 py-2 bg-[#F06292] hover:bg-[#EC407A] text-[#FFFFFF] text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedKey === 'apps-script' ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Script GForm Tersalin</span>
                    </>
                  ) : (
                    <>
                      <FileCode2 className="w-3.5 h-3.5" />
                      <span>Salin Script Pembuat GForm</span>
                    </>
                  )}
                </button>
              </div>

              <h3 className="text-lg font-semibold text-[#000000]">
                Ingin Link <span className="font-mono-tabular text-sm">forms.gle</span> di Akun
                Google Anda Sendiri?
              </h3>
              <p className="text-xs sm:text-sm text-[#3B3B3B] leading-relaxed">
                Karena Google Form harus tersimpan di Google Drive pemilik acara agar file upload
                screenshot masuk ke Drive Anda, kami menyediakan script otomatis yang langsung
                membuat Google Form lengkap dengan validasi{' '}
                <strong className="text-[#000000]">Minimal 3.000 Followers</strong>, kolom{' '}
                <strong className="text-[#000000]">Nama</strong>,{' '}
                <strong className="text-[#000000]">Username IG</strong>,{' '}
                <strong className="text-[#000000]">Username TikTok</strong>, dan{' '}
                <strong className="text-[#000000]">Bukti Follow IG JASEU</strong>:
              </p>

              <ol className="text-xs text-[#313131] space-y-1.5 list-decimal list-inside bg-[#FDF2F2] border border-[#F2CACA] rounded-xl p-3.5">
                <li>
                  Klik tombol <strong>Salin Script Pembuat GForm</strong> di kanan atas, lalu buka{' '}
                  <a
                    href="https://script.google.com/home/start"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#EC407A] underline font-medium"
                  >
                    script.google.com
                  </a>{' '}
                  (Project Baru).
                </li>
                <li>
                  Paste kode di bawah lalu klik tombol <strong>Run / Jalankan</strong>.
                </li>
                <li>
                  Salin URL <span className="font-mono-tabular">docs.google.com/forms/...</span>{' '}
                  yang muncul di Execution Log, atau tempelkan ke panel di sebelah kanan.
                </li>
              </ol>
            </div>

            <div className="relative">
              <pre className="bg-[#FDF5F8] border border-[#F2CACA] text-[#313131] rounded-xl p-3.5 text-[11px] font-mono-tabular overflow-x-auto max-h-48 leading-relaxed">
                {GOOGLE_APPS_SCRIPT_CODE}
              </pre>
            </div>
          </div>

          {/* Right: Connect External GForm Link & Official Palette Reference */}
          <div className="lg:col-span-5 bg-[#FFFFFF] border border-[#F2CACA] rounded-2xl p-5 sm:p-7 flex flex-col justify-between space-y-6">
            <form onSubmit={handleSaveSettings} className="space-y-4">
              <div className="space-y-1">
                <span className="text-xs font-medium text-[#EC407A]">
                  03. Hubungkan Link Google Form / Akun IG Resmi
                </span>
                <h3 className="text-lg font-semibold text-[#000000]">
                  Sinkronisasi Tautan GForm Eksternal
                </h3>
                <p className="text-xs text-[#3B3B3B] leading-relaxed">
                  Jika Anda sudah memiliki URL <span className="font-mono-tabular">forms.gle</span>{' '}
                  atau <span className="font-mono-tabular">docs.google.com/forms</span>, tempel di
                  sini untuk menampilkan tombol pintasan GForm di halaman utama.
                </p>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="external-gform-url"
                  className="block text-xs font-medium text-[#000000]"
                >
                  URL Google Form Eksternal (Opsional)
                </label>
                <div className="relative">
                  <input
                    id="external-gform-url"
                    type="url"
                    value={externalGFormInput}
                    onChange={(e) => setExternalGFormInput(e.target.value)}
                    placeholder="https://docs.google.com/forms/d/e/.../viewform"
                    className="w-full bg-[#FDF2F2] border border-[#F2CACA] rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-[#000000] placeholder:text-[#3B3B3B]/50"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="official-ig-handle"
                  className="block text-xs font-medium text-[#000000]"
                >
                  Username Instagram Resmi JASEU (Target Follow)
                </label>
                <input
                  id="official-ig-handle"
                  type="text"
                  value={officialIgInput}
                  onChange={(e) => setOfficialIgInput(e.target.value)}
                  placeholder="@jaseu.id"
                  className="w-full bg-[#FDF2F2] border border-[#F2CACA] rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-[#000000]"
                />
              </div>

              <div className="flex items-center gap-3 pt-1">
                <button
                  type="submit"
                  disabled={savingConfig}
                  className="px-4 py-2.5 bg-[#F06292] hover:bg-[#EC407A] disabled:opacity-50 text-[#FFFFFF] text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
                >
                  {savingConfig ? 'Menyimpan...' : 'Simpan Pengaturan Link'}
                </button>
                {saveSuccess && (
                  <span className="text-xs font-medium text-[#EC407A] flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" /> Tersimpan
                  </span>
                )}
                {config.externalGFormUrl && (
                  <a
                    href={config.externalGFormUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-medium text-[#313131] hover:text-[#EC407A] underline flex items-center gap-1 whitespace-nowrap"
                  >
                    <span>Buka GForm</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </form>

            {/* Color Palette Reference Extracted from jaseu.co.id */}
            <div className="pt-4 border-t border-[#F2CACA] space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#000000] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#EC407A]" />
                  <span>Palet Warna Resmi jaseu.co.id</span>
                </span>
                <span className="text-[#3B3B3B] font-mono-tabular text-[11px]">
                  Elementor Kit #1914
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {JASEU_PALETTE.slice(0, 6).map((swatch) => (
                  <button
                    key={swatch.hex}
                    type="button"
                    onClick={() => handleCopy(swatch.hex, swatch.hex)}
                    title={`Salin ${swatch.hex} (${swatch.usage})`}
                    className="group flex items-center gap-2 p-1.5 rounded-lg border border-[#F2CACA] bg-[#FDF2F2]/60 hover:bg-[#FDF2F2] transition-colors text-left cursor-pointer"
                  >
                    <span
                      className="w-5 h-5 rounded-md border border-black/10 shrink-0"
                      style={{ backgroundColor: swatch.hex }}
                    />
                    <div className="min-w-0">
                      <div className="text-[11px] font-mono-tabular font-semibold text-[#000000] truncate">
                        {copiedKey === swatch.hex ? 'Copied!' : swatch.hex}
                      </div>
                      <div className="text-[10px] text-[#3B3B3B] truncate">{swatch.name}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

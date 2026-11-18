import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { KolRegistration } from '../types';

interface SubmissionsSectionProps {
  registrations: KolRegistration[];
  onUpdateStatus: (id: string, status: KolRegistration['status']) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onSyncSheets: () => Promise<{ synced: number; error?: string }>;
}

export const SubmissionsSection: React.FC<SubmissionsSectionProps> = ({
  registrations,
  onUpdateStatus,
  onDelete,
  onSyncSheets,
}) => {
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const unsyncedCount = registrations.filter((r) => !r.sheetSynced).length;

  const handleSync = async () => {
    setSyncing(true);
    setSyncMsg(null);
    try {
      const { synced, error } = await onSyncSheets();
      if (error) setSyncMsg({ ok: false, text: `Sync gagal (${synced} terkirim): ${error}` });
      else if (synced === 0) setSyncMsg({ ok: true, text: 'Semua data sudah ada di Google Sheets.' });
      else setSyncMsg({ ok: true, text: `${synced} data berhasil dikirim ke Google Sheets.` });
    } catch {
      setSyncMsg({ ok: false, text: 'Sync gagal: koneksi bermasalah.' });
    } finally {
      setSyncing(false);
    }
  };

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | KolRegistration['status']>('ALL');
  const [previewEntry, setPreviewEntry] = useState<KolRegistration | null>(null);

  const filtered = registrations.filter((item) => {
    const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return matchesStatus;
    return (
      matchesStatus &&
      (item.fullName.toLowerCase().includes(q) ||
        item.igUsername.toLowerCase().includes(q) ||
        item.tiktokUsername.toLowerCase().includes(q) ||
        item.registrationCode.toLowerCase().includes(q) ||
        item.city.toLowerCase().includes(q))
    );
  });

  const handleExportCsv = () => {
    const headers = [
      'Registration ID',
      'Waktu Daftar',
      'Nama Lengkap',
      'Username IG',
      'Followers IG',
      'Username TikTok',
      'Followers TikTok',
      'Total Followers (IG+TikTok)',
      'Memenuhi Syarat (>=3000)',
      'WhatsApp',
      'Domisili',
      'Niche',
      'File Bukti Follow IG JASEU',
      'Status Kurasi',
    ];

    const rows = registrations.map((r) => [
      r.registrationCode,
      new Date(r.createdAt).toLocaleString('id-ID'),
      `"${r.fullName.replace(/"/g, '""')}"`,
      r.igUsername,
      r.igFollowers,
      r.tiktokUsername,
      r.tiktokFollowers,
      r.totalFollowers,
      r.totalFollowers >= 3000 ? 'YA (Eligible)' : 'TIDAK',
      r.whatsapp,
      `"${r.city.replace(/"/g, '""')}"`,
      `"${r.contentNiche.replace(/"/g, '""')}"`,
      `"${r.followProofFileName.replace(/"/g, '""')}"`,
      r.status,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,\uFEFF' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `JASEU_HAIRGLOW_AFFAIR_KOL_Responses_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <section id="data-pendaftar" className="py-12 sm:py-16 border-t border-[#F2CACA]">
      <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-medium text-[#EC407A] mb-1.5">
              Rekapitulasi Respons Form · Real-Time Database
            </p>
            <h2 className="text-2xl sm:text-3xl font-semibold text-[#000000] tracking-tight">
              Data Pendaftar KOL & Affiliate ({registrations.length})
            </h2>
            <p className="mt-1 text-sm text-[#3B3B3B]">
              Verifikasi total followers gabungan (minimal 3.000) dan periksa tangkapan layar bukti
              follow Instagram JASEU.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleSync}
              disabled={syncing}
              className="px-4 py-2.5 bg-[#F06292] hover:bg-[#EC407A] disabled:opacity-60 text-[#FFFFFF] text-xs font-semibold rounded-xl transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
            >
              {syncing ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
              <span>
                Sync ke Google Sheets{unsyncedCount > 0 ? ` (${unsyncedCount} belum)` : ''}
              </span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-4 py-2.5 bg-[#FFFFFF] hover:bg-[#FFE2D8] border border-[#F2CACA] text-[#000000] text-xs font-semibold rounded-xl transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
            >
              <Download className="w-4 h-4 text-[#EC407A]" />
              <span>Unduh CSV</span>
            </button>
            {syncMsg && (
              <p className={`basis-full text-xs ${syncMsg.ok ? 'text-green-700' : 'text-red-600'}`}>
                {syncMsg.text}
              </p>
            )}
          </div>
        </div>

        {/* Filter & Search Toolbar */}
        <div className="bg-[#FFFFFF] border border-[#F2CACA] rounded-2xl p-4 sm:p-5 mb-6">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#3B3B3B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama KOL, @username IG/TikTok, atau kode..."
                className="w-full bg-[#FDF2F2] border border-[#F2CACA] rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-sm text-[#000000] placeholder:text-[#3B3B3B]/60"
              />
            </div>

            {/* Interactive Segmented Control */}
            <div className="flex items-center gap-1 p-1 bg-[#FDF2F2] border border-[#F2CACA] rounded-xl overflow-x-auto">
              {(['ALL', 'Approved', 'Reviewed', 'Pending'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    statusFilter === tab
                      ? 'bg-[#F06292] text-[#FFFFFF]'
                      : 'text-[#313131] hover:text-[#000000]'
                  }`}
                >
                  {tab === 'ALL'
                    ? 'Semua Pendaftar'
                    : tab === 'Approved'
                    ? 'Terverifikasi'
                    : tab === 'Reviewed'
                    ? 'Ditinjau'
                    : 'Menunggu'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Responsive Table / Mobile Cards */}
        <div className="bg-[#FFFFFF] border border-[#F2CACA] rounded-2xl overflow-hidden">
          {filtered.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <p className="text-base font-semibold text-[#000000]">
                Belum ada pendaftar yang sesuai filter pencarian
              </p>
              <p className="text-xs text-[#3B3B3B]">
                Coba ubah kata kunci pencarian atau pilih tab Semua Pendaftar.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#F2CACA] bg-[#FDF5F8] text-[11px] font-semibold text-[#3B3B3B]">
                    <th className="py-3.5 px-4">Nama & ID</th>
                    <th className="py-3.5 px-4">Username IG & TikTok</th>
                    <th className="py-3.5 px-4 text-right">Total Followers</th>
                    <th className="py-3.5 px-4">Bukti Follow IG JASEU</th>
                    <th className="py-3.5 px-4">Status Kurasi</th>
                    <th className="py-3.5 px-4 text-right">Tindakan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2CACA]/70 text-xs sm:text-sm">
                  {filtered.map((item) => (
                    <tr
                      key={item.id}
                      className="hover:bg-[#FDF2F2]/50 transition-colors align-middle"
                    >
                      <td className="py-4 px-4">
                        <div className="font-semibold text-[#000000]">{item.fullName}</div>
                        <div className="text-xs text-[#3B3B3B] mt-0.5 flex items-center gap-1.5">
                          <span className="font-mono-tabular">{item.registrationCode}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.city}</span>
                        </div>
                      </td>

                      <td className="py-4 px-4">
                        <div className="text-xs text-[#000000] font-medium">
                          IG:{' '}
                          <a
                            href={`https://instagram.com/${item.igUsername.replace(/^@/, '')}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="underline decoration-[#F48FB1] hover:text-[#EC407A]"
                          >
                            {item.igUsername}
                          </a>{' '}
                          <span className="font-mono-tabular text-[#3B3B3B]">
                            ({item.igFollowers.toLocaleString('id-ID')})
                          </span>
                        </div>
                        <div className="text-xs text-[#313131] mt-1">
                          TikTok:{' '}
                          <a
                            href={`https://tiktok.com/@${item.tiktokUsername.replace(/^@/, '')}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="underline decoration-[#F48FB1] hover:text-[#EC407A]"
                          >
                            {item.tiktokUsername}
                          </a>{' '}
                          <span className="font-mono-tabular text-[#3B3B3B]">
                            ({item.tiktokFollowers.toLocaleString('id-ID')})
                          </span>
                        </div>
                      </td>

                      <td className="py-4 px-4 text-right">
                        <div className="font-mono-tabular font-semibold text-[#000000]">
                          {item.totalFollowers.toLocaleString('id-ID')}
                        </div>
                        <div className="text-[11px] text-[#EC407A] font-medium mt-0.5">
                          Memenuhi &ge; 3.000
                        </div>
                      </td>

                      <td className="py-4 px-4">
                        <button
                          type="button"
                          onClick={() => setPreviewEntry(item)}
                          className="group flex items-center gap-2.5 text-left p-1.5 pr-3 rounded-xl border border-[#F2CACA] bg-[#FDF2F2] hover:bg-[#FFE2D8] transition-colors cursor-pointer"
                        >
                          <img
                            src={item.followProofUrl}
                            alt={`Bukti follow IG ${item.fullName}`}
                            referrerPolicy="no-referrer"
                            className="w-9 h-9 rounded-lg object-cover border border-[#F2CACA] shrink-0 bg-[#FFFFFF]"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-[#000000] flex items-center gap-1">
                              <Eye className="w-3.5 h-3.5 text-[#EC407A] shrink-0" />
                              <span className="truncate max-w-[130px]">Lihat Screenshot</span>
                            </div>
                            <div className="text-[10px] text-[#3B3B3B] truncate max-w-[140px]">
                              {item.followProofFileName}
                            </div>
                          </div>
                        </button>
                      </td>

                      <td className="py-4 px-4">
                        <select
                          aria-label={`Ubah status untuk ${item.fullName}`}
                          value={item.status}
                          onChange={(e) =>
                            onUpdateStatus(
                              item.id,
                              e.target.value as KolRegistration['status']
                            )
                          }
                          className="bg-[#FDF2F2] border border-[#F2CACA] rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#000000] cursor-pointer"
                        >
                          <option value="Pending">Menunggu Verifikasi</option>
                          <option value="Reviewed">Sedang Ditinjau</option>
                          <option value="Approved">Disetujui (Eligible)</option>
                        </select>
                      </td>

                      <td className="py-4 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => onDelete(item.id)}
                          title="Hapus data pendaftar"
                          className="p-2 text-[#3B3B3B] hover:text-[#cf2e2e] hover:bg-[#FDF2F2] rounded-lg transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Screenshot Proof Lightbox Modal */}
      {previewEntry && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setPreviewEntry(null)}
        >
          <div
            className="bg-[#FFFFFF] border border-[#F2CACA] rounded-2xl max-w-lg w-full overflow-hidden shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#F2CACA] bg-[#FDF5F8]">
              <div>
                <h3 className="text-base font-semibold text-[#000000]">
                  Bukti Follow Instagram JASEU
                </h3>
                <p className="text-xs text-[#3B3B3B]">
                  {previewEntry.fullName} · {previewEntry.igUsername} ·{' '}
                  <span className="font-mono-tabular">
                    {previewEntry.totalFollowers.toLocaleString('id-ID')} Followers
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewEntry(null)}
                className="p-2 rounded-lg text-[#313131] hover:bg-[#FDF2F2] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 bg-[#FDF2F2] flex items-center justify-center max-h-[65vh] overflow-y-auto">
              <img
                src={previewEntry.followProofUrl}
                alt={`Bukti Follow IG ${previewEntry.fullName}`}
                referrerPolicy="no-referrer"
                className="max-h-[55vh] w-auto rounded-xl border border-[#F2CACA] bg-[#FFFFFF] object-contain"
              />
            </div>

            <div className="px-5 py-4 border-t border-[#F2CACA] bg-[#FFFFFF] flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-[#3B3B3B]">
                File: <span className="font-mono-tabular">{previewEntry.followProofFileName}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onUpdateStatus(previewEntry.id, 'Approved');
                    setPreviewEntry({ ...previewEntry, status: 'Approved' });
                  }}
                  className="px-4 py-2 bg-[#F06292] hover:bg-[#EC407A] text-[#FFFFFF] text-xs font-semibold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Verifikasi Bukti Follow</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

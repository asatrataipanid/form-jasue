export interface KolRegistration {
  id: string;
  registrationCode: string;
  fullName: string;
  igUsername: string;
  igFollowers: number;
  tiktokUsername: string;
  tiktokFollowers: number;
  totalFollowers: number;
  whatsapp: string;
  city: string;
  contentNiche: string;
  followProofUrl: string;
  followProofFileName: string;
  status: 'Approved' | 'Reviewed' | 'Pending';
  sheetSynced?: boolean;
  createdAt: string;
}

export interface CampaignConfig {
  externalGFormUrl: string;
  officialIgHandle: string;
  officialWebsiteUrl: string;
  minFollowersRequirement: number;
}

export const JASEU_PALETTE = [
  { name: 'Blush Cream Canvas', hex: '#FDF2F2', usage: 'Dominant Background (60%)' },
  { name: 'Rose Alabaster', hex: '#FDF5F8', usage: 'Elevated Form Surface' },
  { name: 'Pure White', hex: '#FFFFFF', usage: 'Input & Card Surface (30%)' },
  { name: 'Soft Rose Hairline', hex: '#F2CACA', usage: 'Borders & Dividers' },
  { name: 'Warm Peach Silk', hex: '#FFE2D8', usage: 'Secondary Highlight' },
  { name: 'Jaseu Soft Pink', hex: '#F48FB1', usage: 'Interactive Secondary' },
  { name: 'Jaseu Rose Pink', hex: '#F06292', usage: 'Primary CTA Button (10%)' },
  { name: 'Jaseu Deep Rose', hex: '#EC407A', usage: 'Active & Hover State' },
  { name: 'Editorial Charcoal', hex: '#313131', usage: 'Body Typography' },
];

export const GOOGLE_APPS_SCRIPT_CODE = `/**
 * AUTO-GENERATOR GOOGLE FORM: JASEU HAIRGLOW AFFAIR (KOL & Affiliate)
 * Cara Pakai (30 Detik):
 * 1. Buka https://script.google.com -> Klik "Project Baru" (New Project)
 * 2. Paste kode ini lalu klik tombol "Jalankan" (Run) pada fungsi createJaseuHairglowGForm
 * 3. Lihat bagian "Execution Log" di bawah layar untuk menyalin Link Google Form (docs.google.com/forms)
 */
function createJaseuHairglowGForm() {
  var form = FormApp.create('JASEU HAIRGLOW AFFAIR — KOL & Affiliate Registration');
  form.setDescription(
    'Official Registration Form for JASEU HAIRGLOW AFFAIR (jaseu.co.id).\\n\\n' +
    'Persyaratan Wajib Kualifikasi KOL / Affiliate:\\n' +
    '• Minimal 3.000 Total Followers (gabungan atau salah satu across Instagram / TikTok)\\n' +
    '• Wajib follow Instagram resmi @jaseu.id dan melampirkan bukti screenshot.'
  );
  form.setConfirmationMessage(
    'Terima kasih telah mendaftar di JASEU HAIRGLOW AFFAIR! Tim KOL Management JASEU (jaseu.co.id) akan memverifikasi akun dan menghubungi Anda.'
  );
  form.setCollectEmail(true);

  // 1. Nama Lengkap
  form.addTextItem()
    .setTitle('1. Nama Lengkap (Full Name)')
    .setHelpText('Masukkan nama lengkap Anda sesuai identitas / pengiriman PR Package.')
    .setRequired(true);

  // 2. Username Instagram
  form.addTextItem()
    .setTitle('2. Username Instagram (@username)')
    .setHelpText('Contoh: @clarissaaurelia (Pastikan akun tidak di-private selama proses kurasi)')
    .setRequired(true);

  // 3. Username TikTok
  form.addTextItem()
    .setTitle('3. Username TikTok (@username)')
    .setHelpText('Contoh: @clarissa.glows')
    .setRequired(true);

  // 4. Total Followers across IG/TikTok (Validasi Minimal 3.000)
  var followerValidation = FormApp.createTextValidation()
    .setHelpText('Maaf, persyaratan minimal adalah 3.000 followers across IG/TikTok.')
    .requireNumberGreaterThanOrEqualTo(3000)
    .build();

  form.addTextItem()
    .setTitle('4. Total Jumlah Followers Gabungan (Instagram + TikTok)')
    .setHelpText('Persyaratan wajib: Minimal 3.000 followers across IG/TikTok. Masukkan angka saja (contoh: 4500).')
    .setValidation(followerValidation)
    .setRequired(true);

  // 5. Nomor WhatsApp Aktif
  form.addTextItem()
    .setTitle('5. Nomor WhatsApp Aktif (Untuk Koordinasi Brief & Pengiriman PR Kit)')
    .setHelpText('Contoh: 081288419021')
    .setRequired(true);

  // 6. Bukti Follow IG JASEU (Screenshot)
  form.addParagraphTextItem()
    .setTitle('6. Bukti Follow Instagram @jaseu.id (Link Screenshot Google Drive / Bukti Follow)')
    .setHelpText(
      'Catatan: Pada Google Forms publik, Anda juga dapat mengubah tipe pertanyaan ini di editor Google Form menjadi "File Upload" (Upload File) agar KOL dapat langsung mengunggah gambar screenshot bukti follow IG JASEU.'
    )
    .setRequired(true);

  // Buat Spreadsheet otomatis untuk menampung hasil pendaftaran
  var ss = SpreadsheetApp.create('JASEU HAIRGLOW AFFAIR — Responses KOL & Affiliate');
  form.setDestination(FormApp.DestinationType.SPREADSHEET, ss.getId());

  Logger.log('====================================================');
  Logger.log('BERHASIL DIBUAT! Salin Link GForm di bawah ini:');
  Logger.log('Link Pendaftaran KOL (Shareable URL): ' + form.getPublishedUrl());
  Logger.log('Link Edit Form (Admin): ' + form.getEditUrl());
  Logger.log('Link Google Sheets Data Pendaftar: ' + ss.getUrl());
  Logger.log('====================================================');
}`;

export type UserRole = 'owner' | 'staff' | 'kru' | 'freelancer' | 'klien';

export type ProjectStatus =
  | 'menunggu_konfirmasi'
  | 'meeting_konsep'
  | 'budgeting'
  | 'po_terbit'
  | 'produksi'
  | 'terkirim'
  | 'revisi'
  | 'selesai'
  | 'dibatalkan';

export const PROJECT_STATUS_LIST: ProjectStatus[] = [
  'menunggu_konfirmasi',
  'meeting_konsep',
  'budgeting',
  'po_terbit',
  'produksi',
  'terkirim',
  'revisi',
  'selesai',
  'dibatalkan',
];

export const STATUS_LABELS: Record<ProjectStatus, string> = {
  menunggu_konfirmasi: 'Menunggu Konfirmasi',
  meeting_konsep: 'Meeting Konsep',
  budgeting: 'Budgeting',
  po_terbit: 'PO Terbit',
  produksi: 'Produksi',
  terkirim: 'Terkirim',
  revisi: 'Revisi',
  selesai: 'Selesai',
  dibatalkan: 'Dibatalkan',
};

export const STATUS_TEXT_CLASS: Record<ProjectStatus, string> = {
  menunggu_konfirmasi: 'text-slate-600',
  meeting_konsep: 'text-blue-700',
  budgeting: 'text-indigo-700',
  po_terbit: 'text-sky-700',
  produksi: 'text-blue-800 font-semibold',
  terkirim: 'text-teal-700',
  revisi: 'text-amber-700 font-semibold',
  selesai: 'text-emerald-700 font-semibold',
  dibatalkan: 'text-red-700',
};

export interface AuthUser {
  id: number;
  username: string;
  nama: string;
  email: string;
  role: UserRole;
  unit_id: number | null;
  contact_id: number | null;
}

export interface ProjectSummary {
  id: number;
  client_id: number;
  client_nama: string;
  status: ProjectStatus;
  sumber: 'website' | 'staff';
  lokasi: string | null;
  tanggal_mulai: string | null;
  tanggal_selesai: string | null;
  deadline: string | null;
  dibuat_at: string;
  nomor_po: string | null;
  total_tagihan: number;
  total_dibayar: number;
  sisa_bayar: number;
  jumlah_kru: number;
  total_tahap: number;
  tahap_selesai: number;
  kendala_terbuka: number;
  revisi_terbuka: number;
}

export interface ProjectDetailResponse {
  project: {
    id: number;
    client_id: number;
    client_nama: string;
    client_alamat: string | null;
    pembuat_nama: string | null;
    status: ProjectStatus;
    sumber: 'website' | 'staff';
    lokasi: string | null;
    tanggal_mulai: string | null;
    tanggal_selesai: string | null;
    deadline: string | null;
    dibuat_at: string;
  };
  po: {
    id: number;
    project_id: number;
    nomor_po: string;
    tanggal_po: string;
    link_dokumen: string | null;
  } | null;
  items: Array<{
    id: number;
    package_id: number;
    paket_nama: string;
    layanan_nama: string;
    satuan: string;
    tipe_item: 'utama' | 'tambahan';
    kuantitas: number;
    harga_satuan_snapshot: number;
    subtotal: number;
  }>;
  contacts: Array<{
    contact_id: number;
    peran: string;
    nama: string;
    jabatan: string | null;
    nomor_hp: string;
    email: string | null;
  }>;
  crew: Array<{
    user_id: number;
    peran: string;
    username: string;
    nama: string;
    role: UserRole;
    tipe_kontrak: string | null;
    keahlian: string | null;
  }>;
  tahapan: Array<{
    id: number;
    nama_tahap: string;
    urutan: number;
    deadline_tahap: string | null;
    selesai: number;
  }>;
  deliverables: Array<{
    id: number;
    versi: number;
    judul: string;
    link: string;
    tipe: string;
    tahap: string;
    tampil_ke_klien: number;
  }>;
  revisi: Array<{
    id: number;
    jenis: 'minor' | 'mayor';
    tanggal: string;
    sumber_feedback: string;
    items: Array<{
      id: number;
      deskripsi: string;
      status: 'terbuka' | 'selesai';
    }>;
  }>;
  kendala: Array<{
    id: number;
    kategori: 'teknis' | 'non_teknis';
    deskripsi: string;
    tanggal: string;
    status: 'terbuka' | 'selesai';
  }>;
  payments: Array<{
    id: number;
    jumlah: number;
    metode: 'qris' | 'transfer' | 'tunai';
    tanggal_bayar: string;
    bukti: string | null;
    catatan: string | null;
    pencatat_nama: string;
  }>;
  logs: Array<{
    id: number;
    status_lama: ProjectStatus | null;
    status_baru: ProjectStatus;
    pengubah_nama: string | null;
    diubah_at: string;
  }>;
  summary: {
    total_tagihan: number;
    total_dibayar: number;
    sisa_bayar: number;
  };
}

export interface CatalogPackage {
  id: number;
  jenis_layanan_id: number;
  nama: string;
  harga_dasar: number;
  satuan: 'paket' | 'menit' | 'modul';
  tipe: 'utama' | 'tambahan';
  deskripsi: string | null;
  is_active: number;
  layanan_nama: string;
  unit_id: number;
  unit_nama: string;
}

export interface CatalogData {
  units: Array<{ id: number; nama: string; lokasi: string | null }>;
  services: Array<{ id: number; unit_id: number; kode: string; nama: string; unit_nama: string }>;
  packages: CatalogPackage[];
  templates?: Array<{ id: number; jenis_layanan_id: number; nama_tahap: string; urutan: number; layanan_nama: string }>;
}

export interface ClientRow {
  id: number;
  nama_perusahaan: string;
  alamat: string | null;
  sumber: string | null;
  jumlah_proyek: number;
  total_nilai_proyek: number;
  contacts: Array<{
    id: number;
    client_id: number;
    nama: string;
    jabatan: string | null;
    nomor_hp: string;
    email: string | null;
  }>;
}

export interface TeamUserRow {
  id: number;
  username: string;
  nama: string;
  email: string;
  role: UserRole;
  unit_id: number | null;
  contact_id: number | null;
  has_password: number;
  unit_nama: string | null;
  staf_jabatan: string | null;
  tipe_kontrak: string | null;
  keahlian: string | null;
  proyek_aktif: number;
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

export function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  const clean = dateStr.slice(0, 10);
  const parts = clean.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

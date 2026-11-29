import { Camera, CheckCircle2, Film, Plus, Trash2 } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';
import { type CatalogData, formatRupiah } from '../types';

interface PortalViewProps {
  onBackToStudio?: () => void;
  showHeader?: boolean;
}

const STUDIO_IMAGES: Record<number, { src: string; alt: string }> = {
  1: {
    src: '/src/assets/images/raya_kreatif_studio_1795926777083.jpg',
    alt: 'Raya Kreatif Studio — Fasilitas produksi video dan fotografi komersial di Jakarta Timur',
  },
  2: {
    src: '/src/assets/images/raya_kreatif_innovation_1795926777932.jpg',
    alt: 'Raya Kreatif Innovation — Workstation animasi 2D dan pengembangan modul LMS e-learning',
  },
};

export const PortalView: React.FC<PortalViewProps> = ({ onBackToStudio, showHeader = false }) => {
  const [catalog, setCatalog] = useState<CatalogData | null>(null);
  const [loading, setLoading] = useState(true);
  const [brokenImg, setBrokenImg] = useState<Record<number, boolean>>({});

  // Order form state
  const [namaPerusahaan, setNamaPerusahaan] = useState('');
  const [alamat, setAlamat] = useState('');
  const [namaKontak, setNamaKontak] = useState('');
  const [jabatan, setJabatan] = useState('');
  const [nomorHp, setNomorHp] = useState('');
  const [email, setEmail] = useState('');
  const [lokasi, setLokasi] = useState('');
  const [tanggalMulai, setTanggalMulai] = useState('');
  const [deadline, setDeadline] = useState('');
  const [selectedItems, setSelectedItems] = useState<Array<{ package_id: number; kuantitas: number }>>([]);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedOrderId, setSubmittedOrderId] = useState<number | null>(null);

  useEffect(() => {
    apiRequest<CatalogData>('/api/public/catalog')
      .then((data) => {
        setCatalog(data);
        if (data.packages.length > 0) {
          setSelectedItems([{ package_id: data.packages[0].id, kuantitas: 1 }]);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const addOrderItem = (pkgId?: number) => {
    if (!catalog || catalog.packages.length === 0) return;
    const idToAdd = pkgId ?? catalog.packages[0].id;
    setSelectedItems((prev) => {
      const existing = prev.find((i) => i.package_id === idToAdd);
      if (existing) {
        return prev.map((i) => (i.package_id === idToAdd ? { ...i, kuantitas: i.kuantitas + 1 } : i));
      }
      return [...prev, { package_id: idToAdd, kuantitas: 1 }];
    });
  };

  const updateQty = (idx: number, qty: number) => {
    setSelectedItems((prev) => prev.map((item, i) => (i === idx ? { ...item, kuantitas: qty } : item)));
  };

  const removeItem = (idx: number) => {
    setSelectedItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const estimatedTotal = selectedItems.reduce((sum, item) => {
    const pkg = catalog?.packages.find((p) => p.id === item.package_id);
    return sum + (pkg ? pkg.harga_dasar * (Number(item.kuantitas) || 0) : 0);
  }, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{ id: number }>('/api/public/orders', {
        method: 'POST',
        body: JSON.stringify({
          nama_perusahaan: namaPerusahaan,
          alamat,
          nama_kontak: namaKontak,
          jabatan,
          nomor_hp: nomorHp,
          email,
          lokasi,
          tanggal_mulai: tanggalMulai || undefined,
          deadline: deadline || undefined,
          items: selectedItems,
        }),
      });
      setSubmittedOrderId(res.id);
      setNamaPerusahaan('');
      setAlamat('');
      setNamaKontak('');
      setJabatan('');
      setNomorHp('');
      setEmail('');
      setLokasi('');
      setTanggalMulai('');
      setDeadline('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim permintaan proyek.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {showHeader && (
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
              FNN Creative Lab
            </span>
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
              <a href="#unit-bisnis" className="hover:text-slate-900 whitespace-nowrap shrink-0">
                Unit Bisnis
              </a>
              <a href="#katalog-paket" className="hover:text-slate-900 whitespace-nowrap shrink-0">
                Paket Layanan
              </a>
              <a href="#form-order" className="hover:text-slate-900 whitespace-nowrap shrink-0">
                Ajukan Proyek
              </a>
            </nav>
            <div className="shrink-0">
              {onBackToStudio && (
                <button
                  type="button"
                  onClick={onBackToStudio}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  Masuk Workspace Studio
                </button>
              )}
            </div>
          </div>
        </header>
      )}

      <main className="mx-auto max-w-6xl space-y-12 px-6 py-10">
        {/* Hero */}
        <section className="space-y-4">
          <p className="text-xs font-medium text-slate-500">
            Jakarta Timur · Raya Kreatif Studio &amp; Raya Kreatif Innovation
          </p>
          <h1 className="font-display max-w-3xl text-3xl font-semibold tracking-tight text-slate-900 md:text-4xl [text-wrap:balance]">
            Produksi Video Korporat, Animasi 2D, Modul LMS, dan Dokumentasi Studio
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-slate-600">
            Pilih paket layanan dari dua unit bisnis kami dan ajukan kebutuhan proyek Anda secara langsung. Setiap pesanan tercatat otomatis dengan estimasi biaya transparan dan alur produksi terstruktur.
          </p>
        </section>

        {/* Business Units */}
        <section id="unit-bisnis" className="grid gap-6 md:grid-cols-2">
          {(catalog?.units || []).map((unit) => {
            const imgMeta = STUDIO_IMAGES[unit.id];
            const isBroken = brokenImg[unit.id];
            return (
              <div key={unit.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="aspect-video w-full bg-slate-100">
                  {imgMeta && !isBroken ? (
                    <img
                      src={imgMeta.src}
                      alt={imgMeta.alt}
                      referrerPolicy="no-referrer"
                      onError={() => setBrokenImg((prev) => ({ ...prev, [unit.id]: true }))}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-slate-100 text-slate-500">
                      {unit.id === 1 ? <Camera className="h-7 w-7" /> : <Film className="h-7 w-7" />}
                      <span className="text-sm font-medium text-slate-700">{unit.nama}</span>
                    </div>
                  )}
                </div>
                <div className="p-5">
                  <h2 className="font-display text-lg font-semibold text-slate-900">{unit.nama}</h2>
                  <p className="mt-1 text-sm text-slate-600">{unit.lokasi}</p>
                </div>
              </div>
            );
          })}
        </section>

        {/* Service Packages Catalog */}
        <section id="katalog-paket" className="space-y-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-slate-900">Katalog Paket Layanan Aktif</h2>
            <p className="text-sm text-slate-600">Klik tambahkan untuk memasukkan paket ke formulir pengajuan proyek.</p>
          </div>

          {loading ? (
            <div className="grid gap-4 md:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-44 animate-pulse rounded-xl border border-slate-200 bg-white" />
              ))}
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {catalog?.packages.map((pkg) => (
                <div key={pkg.id} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5">
                  <div>
                    <div className="text-xs text-slate-500">
                      <span>{pkg.unit_nama}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{pkg.tipe === 'utama' ? 'Paket Utama' : 'Add-on'}</span>
                    </div>
                    <h3 className="mt-2 font-display text-base font-semibold text-slate-900">{pkg.nama}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{pkg.deskripsi || pkg.layanan_nama}</p>
                  </div>
                  <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                    <div>
                      <span className="font-mono text-base font-semibold text-slate-900 tabular-nums">
                        {formatRupiah(pkg.harga_dasar)}
                      </span>
                      <span className="ml-1 text-xs text-slate-500">/ {pkg.satuan}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => addOrderItem(pkg.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Pilih
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Order Form */}
        <section id="form-order" className="rounded-xl border border-slate-200 bg-white p-6 md:p-8">
          <div className="mb-6">
            <h2 className="font-display text-xl font-semibold text-slate-900">Formulir Pemesanan Proyek</h2>
            <p className="mt-1 text-sm text-slate-600">
              Pesanan dikirim langsung ke sistem manajemen studio (status awal: Menunggu Konfirmasi).
            </p>
          </div>

          {submittedOrderId && (
            <div className="mb-6 flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
              <div>
                <p className="font-semibold">Permintaan Proyek #{submittedOrderId} Berhasil Diterima</p>
                <p className="mt-0.5 text-emerald-800">
                  Data perusahaan, kontak PIC, item penawaran, dan tahapan awal telah tersimpan ke basis data FNN Creative Lab.
                </p>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">Nama Perusahaan / Klien *</label>
                <input
                  type="text"
                  required
                  value={namaPerusahaan}
                  onChange={(e) => setNamaPerusahaan(e.target.value)}
                  placeholder="Contoh: PT Nusantara Energi"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">Alamat Kantor</label>
                <input
                  type="text"
                  value={alamat}
                  onChange={(e) => setAlamat(e.target.value)}
                  placeholder="Jl. TB Simatupang, Jakarta Selatan"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">Nama Kontak PIC *</label>
                <input
                  type="text"
                  required
                  value={namaKontak}
                  onChange={(e) => setNamaKontak(e.target.value)}
                  placeholder="Nama lengkap PIC"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">Jabatan PIC</label>
                <input
                  type="text"
                  value={jabatan}
                  onChange={(e) => setJabatan(e.target.value)}
                  placeholder="Mis. Manager HSSE / HR Training"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">Nomor WhatsApp (9–15 digit) *</label>
                <input
                  type="text"
                  required
                  value={nomorHp}
                  onChange={(e) => setNomorHp(e.target.value)}
                  placeholder="081234567890"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">Email Kontak</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="pic@perusahaan.co.id"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">Lokasi Syuting / Produksi</label>
                <input
                  type="text"
                  value={lokasi}
                  onChange={(e) => setLokasi(e.target.value)}
                  placeholder="Lokasi acara atau Remote / Studio"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">Rencana Mulai</label>
                  <input
                    type="date"
                    value={tanggalMulai}
                    onChange={(e) => setTanggalMulai(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">Target Deadline</label>
                  <input
                    type="date"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Selected Items */}
            <div className="border-t border-slate-200 pt-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">Item Paket yang Dipesan</h3>
                <button
                  type="button"
                  onClick={() => addOrderItem()}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Baris
                </button>
              </div>

              <div className="space-y-2.5">
                {selectedItems.map((item, idx) => {
                  const pkg = catalog?.packages.find((p) => p.id === item.package_id);
                  return (
                    <div key={`${item.package_id}-${idx}`} className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <select
                        value={item.package_id}
                        onChange={(e) =>
                          setSelectedItems((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, package_id: Number(e.target.value) } : row))
                          )
                        }
                        className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900"
                      >
                        {catalog?.packages.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.nama} ({formatRupiah(p.harga_dasar)} / {p.satuan})
                          </option>
                        ))}
                      </select>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={0.5}
                          step={0.5}
                          value={item.kuantitas}
                          onChange={(e) => updateQty(idx, Number(e.target.value))}
                          className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-right font-mono text-sm tabular-nums"
                        />
                        <span className="w-12 text-xs text-slate-600">{pkg?.satuan || 'paket'}</span>
                      </div>
                      <div className="w-36 text-right font-mono text-sm font-medium text-slate-900 tabular-nums">
                        {formatRupiah((pkg?.harga_dasar || 0) * (Number(item.kuantitas) || 0))}
                      </div>
                      {selectedItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeItem(idx)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 hover:text-red-700"
                          aria-label="Hapus item"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-5">
                <div>
                  <span className="text-xs text-slate-500">Estimasi Total Nilai Proyek</span>
                  <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                    {formatRupiah(estimatedTotal)}
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={submitting || selectedItems.length === 0}
                  className="rounded-lg bg-slate-900 px-6 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  {submitting ? 'Mengirim Pesanan...' : 'Kirim Permintaan Proyek'}
                </button>
              </div>
            </div>
          </form>
        </section>
      </main>
    </div>
  );
};

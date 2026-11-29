import { Plus } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';
import { type AuthUser, type CatalogData, formatRupiah } from '../types';

export const CatalogView: React.FC<{ user: AuthUser }> = ({ user }) => {
  const [catalog, setCatalog] = useState<CatalogData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [layananId, setLayananId] = useState<number>(1);
  const [nama, setNama] = useState('');
  const [harga, setHarga] = useState('');
  const [satuan, setSatuan] = useState<'paket' | 'menit' | 'modul'>('paket');
  const [tipe, setTipe] = useState<'utama' | 'tambahan'>('utama');
  const [deskripsi, setDeskripsi] = useState('');

  const load = useCallback(async () => {
    try {
      const data = await apiRequest<CatalogData>('/api/catalog');
      setCatalog(data);
      if (data.services.length > 0) setLayananId(data.services[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat katalog.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const canEdit = user.role === 'owner' || user.role === 'staff';

  const handleAddPackage = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/api/catalog/packages', {
        method: 'POST',
        body: JSON.stringify({
          jenis_layanan_id: layananId,
          nama,
          harga_dasar: Number(harga),
          satuan,
          tipe,
          deskripsi,
        }),
      });
      setNama('');
      setHarga('');
      setDeskripsi('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambahkan paket.');
    }
  };

  const toggleActive = async (id: number, current: number) => {
    try {
      await apiRequest(`/api/catalog/packages/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: current !== 1 }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah status paket.');
    }
  };

  if (loading || !catalog) {
    return <div className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white" />;
  }

  return (
    <div className="space-y-8">
      {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}

      {/* Unit Bisnis */}
      <div className="grid gap-4 md:grid-cols-2">
        {catalog.units.map((u) => (
          <div key={u.id} className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="text-xs text-slate-500">Unit Bisnis #{u.id}</div>
            <h3 className="mt-1 font-display text-lg font-semibold text-slate-900">{u.nama}</h3>
            <p className="mt-1 text-sm text-slate-600">{u.lokasi || 'Jakarta Timur'}</p>
          </div>
        ))}
      </div>

      {/* Paket Layanan Table */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="font-display text-base font-semibold text-slate-900">Daftar Paket Layanan (paket)</h2>
          <p className="text-xs text-slate-500">Harga acuan digunakan otomatis sebagai snapshot saat membuat penawaran proyek.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="px-5 py-3">Paket &amp; Layanan</th>
                <th className="px-4 py-3">Unit Bisnis</th>
                <th className="px-4 py-3">Tipe</th>
                <th className="px-4 py-3 text-right">Harga Dasar</th>
                <th className="px-4 py-3">Status</th>
                {canEdit && <th className="px-5 py-3 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {catalog.packages.map((p) => (
                <tr key={p.id}>
                  <td className="px-5 py-3.5">
                    <div className="font-medium text-slate-900">{p.nama}</div>
                    <div className="text-xs text-slate-500">{p.layanan_nama}</div>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-slate-600">{p.unit_nama}</td>
                  <td className="px-4 py-3.5 text-xs text-slate-600">{p.tipe}</td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs font-medium text-slate-900 tabular-nums">
                    {formatRupiah(p.harga_dasar)} / {p.satuan}
                  </td>
                  <td className="px-4 py-3.5 text-xs">
                    <span className={p.is_active === 1 ? 'text-emerald-700 font-medium' : 'text-slate-400'}>
                      {p.is_active === 1 ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </td>
                  {canEdit && (
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => toggleActive(p.id, p.is_active)}
                        className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-50"
                      >
                        {p.is_active === 1 ? 'Nonaktifkan' : 'Aktifkan'}
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Package Form */}
      {canEdit && (
        <form onSubmit={handleAddPackage} className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <h3 className="font-display text-base font-semibold text-slate-900">Tambah Paket Baru</h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <select
              value={layananId}
              onChange={(e) => setLayananId(Number(e.target.value))}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            >
              {catalog.services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nama}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="Nama paket"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="number"
              required
              min={1}
              value={harga}
              onChange={(e) => setHarga(e.target.value)}
              placeholder="Harga dasar (Rp)"
              className="rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
            />
            <div className="flex gap-2">
              <select
                value={satuan}
                onChange={(e) => setSatuan(e.target.value as 'paket' | 'menit' | 'modul')}
                className="flex-1 rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
              >
                <option value="paket">paket</option>
                <option value="menit">menit</option>
                <option value="modul">modul</option>
              </select>
              <select
                value={tipe}
                onChange={(e) => setTipe(e.target.value as 'utama' | 'tambahan')}
                className="flex-1 rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
              >
                <option value="utama">utama</option>
                <option value="tambahan">tambahan</option>
              </select>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
              placeholder="Deskripsi singkat isi paket..."
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Simpan Paket
            </button>
          </div>
        </form>
      )}

      {/* Template Tahapan */}
      {catalog.templates && catalog.templates.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="font-display text-base font-semibold text-slate-900">Template Tahapan Standar (tahapan_template)</h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {catalog.services.map((srv) => {
              const steps = catalog.templates?.filter((t) => t.jenis_layanan_id === srv.id) || [];
              if (steps.length === 0) return null;
              return (
                <div key={srv.id} className="rounded-lg border border-slate-200 p-4">
                  <div className="text-xs font-semibold text-slate-900">{srv.nama}</div>
                  <ol className="mt-2 space-y-1 text-xs text-slate-600">
                    {steps.map((st) => (
                      <li key={st.id}>
                        {st.urutan}. {st.nama_tahap}
                      </li>
                    ))}
                  </ol>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

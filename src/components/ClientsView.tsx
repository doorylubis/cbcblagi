import { Plus } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';
import { type AuthUser, type ClientRow, formatRupiah } from '../types';

export const ClientsView: React.FC<{ user: AuthUser }> = ({ user }) => {
  const [clients, setClients] = useState<ClientRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [namaPerusahaan, setNamaPerusahaan] = useState('');
  const [alamat, setAlamat] = useState('');
  const [sumber, setSumber] = useState('referensi');
  const [contactNama, setContactNama] = useState('');
  const [contactJabatan, setContactJabatan] = useState('');
  const [contactHp, setContactHp] = useState('');
  const [contactEmail, setContactEmail] = useState('');

  const load = useCallback(async () => {
    try {
      const data = await apiRequest<ClientRow[]>('/api/clients');
      setClients(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat daftar klien.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const canManage = user.role === 'owner' || user.role === 'staff';

  const handleAddClient = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/api/clients', {
        method: 'POST',
        body: JSON.stringify({
          nama_perusahaan: namaPerusahaan,
          alamat,
          sumber,
          contact_nama: contactNama || undefined,
          contact_jabatan: contactJabatan || undefined,
          contact_hp: contactHp || undefined,
          contact_email: contactEmail || undefined,
        }),
      });
      setNamaPerusahaan('');
      setAlamat('');
      setContactNama('');
      setContactJabatan('');
      setContactHp('');
      setContactEmail('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan klien.');
    }
  };

  if (loading) {
    return <div className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white" />;
  }

  return (
    <div className="space-y-6">
      {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}

      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="font-display text-base font-semibold text-slate-900">Direktori Klien &amp; Kontak PIC</h2>
          <p className="text-xs text-slate-500">Nomor WhatsApp dan email divalidasi mengikuti aturan basis data FNN Creative Lab.</p>
        </div>

        <div className="divide-y divide-slate-100">
          {clients.map((c) => (
            <div key={c.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h3 className="font-display text-base font-semibold text-slate-900">{c.nama_perusahaan}</h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {c.alamat || 'Alamat belum tercatat'} · Sumber: {c.sumber || '—'}
                  </p>
                </div>
                <div className="text-right">
                  <div className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {formatRupiah(c.total_nilai_proyek)}
                  </div>
                  <div className="text-xs text-slate-500">{c.jumlah_proyek} proyek</div>
                </div>
              </div>

              {c.contacts.length > 0 && (
                <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {c.contacts.map((ct) => (
                    <div key={ct.id} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                      <div className="font-medium text-slate-900">{ct.nama}</div>
                      <div className="text-slate-500">{ct.jabatan || 'Kontak PIC'}</div>
                      <div className="mt-1 font-mono text-slate-700">{ct.nomor_hp}</div>
                      {ct.email && <div className="truncate text-slate-500">{ct.email}</div>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {canManage && (
        <form onSubmit={handleAddClient} className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <h3 className="font-display text-base font-semibold text-slate-900">Tambah Klien &amp; Kontak Baru</h3>
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              required
              value={namaPerusahaan}
              onChange={(e) => setNamaPerusahaan(e.target.value)}
              placeholder="Nama perusahaan / perorangan *"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={alamat}
              onChange={(e) => setAlamat(e.target.value)}
              placeholder="Alamat kantor"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={sumber}
              onChange={(e) => setSumber(e.target.value)}
              placeholder="Sumber (referensi, website, instagram)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-4">
            <input
              type="text"
              value={contactNama}
              onChange={(e) => setContactNama(e.target.value)}
              placeholder="Nama kontak PIC"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={contactJabatan}
              onChange={(e) => setContactJabatan(e.target.value)}
              placeholder="Jabatan"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={contactHp}
              onChange={(e) => setContactHp(e.target.value)}
              placeholder="No. WhatsApp (9–15 digit)"
              className="rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
            />
            <input
              type="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder="Email kontak"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" />
            Simpan Klien
          </button>
        </form>
      )}
    </div>
  );
};

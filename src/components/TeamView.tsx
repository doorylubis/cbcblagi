import { KeyRound, Plus } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';
import type { AuthUser, TeamUserRow } from '../types';

export const TeamView: React.FC<{ user: AuthUser }> = ({ user }) => {
  const [users, setUsers] = useState<TeamUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // New user form (owner only)
  const [username, setUsername] = useState('');
  const [nama, setNama] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'staff' | 'kru' | 'freelancer'>('kru');
  const [unitId, setUnitId] = useState<number>(1);
  const [jabatan, setJabatan] = useState('');
  const [keahlian, setKeahlian] = useState('');

  // Reset password modal inline
  const [resetUserId, setResetUserId] = useState<number | null>(null);
  const [resetPassword, setResetPassword] = useState('');

  const load = useCallback(async () => {
    try {
      const data = await apiRequest<TeamUserRow[]>('/api/users');
      setUsers(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data tim.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await apiRequest('/api/users', {
        method: 'POST',
        body: JSON.stringify({
          username,
          nama,
          email,
          password,
          role,
          unit_id: unitId,
          jabatan: role === 'staff' ? jabatan : undefined,
          tipe_kontrak: role === 'freelancer' ? 'freelance' : 'internal',
          keahlian: role !== 'staff' ? keahlian : undefined,
        }),
      });
      setUsername('');
      setNama('');
      setEmail('');
      setPassword('');
      setJabatan('');
      setKeahlian('');
      setNotice('Akun anggota tim berhasil dibuat.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambah anggota tim.');
    }
  };

  const handleSetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetUserId) return;
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/api/users/${resetUserId}/password`, {
        method: 'PATCH',
        body: JSON.stringify({ password: resetPassword }),
      });
      setResetUserId(null);
      setResetPassword('');
      setNotice('Kata sandi akun berhasil diperbarui.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengatur kata sandi.');
    }
  };

  if (loading) {
    return <div className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white" />;
  }

  return (
    <div className="space-y-6">
      {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}
      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="font-display text-base font-semibold text-slate-900">Tim Studio, Staf &amp; Kru Produksi</h2>
          <p className="text-xs text-slate-500">Mencakup tabel users serta subtipe 1:1 staf dan kru (internal / freelance).</p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="px-5 py-3">Nama &amp; Username</th>
                <th className="px-4 py-3">Peran</th>
                <th className="px-4 py-3">Unit / Subtipe</th>
                <th className="px-4 py-3">Jabatan / Keahlian</th>
                <th className="px-4 py-3 text-right">Proyek Aktif</th>
                {user.role === 'owner' && <th className="px-5 py-3 text-right">Akses</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-5 py-3.5">
                    <div className="font-medium text-slate-900">{u.nama}</div>
                    <div className="font-mono text-xs text-slate-500">
                      @{u.username} · {u.email}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-xs font-medium text-slate-700">{u.role}</td>
                  <td className="px-4 py-3.5 text-xs text-slate-600">
                    {u.unit_nama || 'Lintas Unit'}
                    {u.tipe_kontrak ? ` · ${u.tipe_kontrak}` : ''}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-slate-600">
                    {u.staf_jabatan || u.keahlian || (u.role === 'owner' ? 'Pemilik Studio' : 'Akun Klien')}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums">{u.proyek_aktif}</td>
                  {user.role === 'owner' && (
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setResetUserId(u.id);
                          setResetPassword('');
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                      >
                        <KeyRound className="h-3 w-3" />
                        {u.has_password ? 'Ubah Sandi' : 'Aktifkan Sandi'}
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {resetUserId !== null && user.role === 'owner' && (
        <form onSubmit={handleSetPassword} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <span className="text-xs font-medium text-slate-700">
            Atur Kata Sandi untuk @{users.find((m) => m.id === resetUserId)?.username}:
          </span>
          <input
            type="password"
            required
            minLength={6}
            value={resetPassword}
            onChange={(e) => setResetPassword(e.target.value)}
            placeholder="Kata sandi baru (min. 6 karakter)"
            className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          />
          <button
            type="submit"
            className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
          >
            Simpan
          </button>
          <button
            type="button"
            onClick={() => setResetUserId(null)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-700"
          >
            Batal
          </button>
        </form>
      )}

      {user.role === 'owner' && (
        <form onSubmit={handleAddUser} className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <h3 className="font-display text-base font-semibold text-slate-900">Tambah Akun Staf / Kru Baru</h3>
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Username *"
              className="rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
            />
            <input
              type="text"
              required
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="Nama lengkap *"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email *"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Kata sandi (min. 6 karakter) *"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as 'staff' | 'kru' | 'freelancer')}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            >
              <option value="staff">staff</option>
              <option value="kru">kru (internal)</option>
              <option value="freelancer">freelancer</option>
            </select>
            <select
              value={unitId}
              onChange={(e) => setUnitId(Number(e.target.value))}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            >
              <option value={1}>Raya Kreatif Studio</option>
              <option value={2}>Raya Kreatif Innovation</option>
            </select>
          </div>
          <div className="flex flex-wrap gap-3">
            {role === 'staff' ? (
              <input
                type="text"
                required
                value={jabatan}
                onChange={(e) => setJabatan(e.target.value)}
                placeholder="Jabatan staf *"
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            ) : (
              <input
                type="text"
                value={keahlian}
                onChange={(e) => setKeahlian(e.target.value)}
                placeholder="Keahlian (mis. Motion Graphic & Colorist)"
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            )}
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Buat Akun
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

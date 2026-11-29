import { Lock } from 'lucide-react';
import React, { useState } from 'react';
import { apiRequest, setAuthToken } from '../lib/api';
import type { AuthUser } from '../types';
import { PortalView } from './PortalView';

interface AuthGateProps {
  needsSetup: boolean;
  ownerEmail: string;
  onAuthenticated: (user: AuthUser) => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({ needsSetup, ownerEmail, onAuthenticated }) => {
  const [mode, setMode] = useState<'studio' | 'portal'>('studio');

  // Bootstrap setup state
  const [ownerName, setOwnerName] = useState('Fauzan Pratama');
  const [setupPassword, setSetupPassword] = useState('');

  // Login state
  const [identifier, setIdentifier] = useState(ownerEmail);
  const [password, setPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/bootstrap', {
        method: 'POST',
        body: JSON.stringify({ nama: ownerName, password: setupPassword }),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengaktivasi akun owner.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier, password }),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk ke workspace.');
    } finally {
      setLoading(false);
    }
  };

  if (mode === 'portal') {
    return <PortalView showHeader onBackToStudio={() => setMode('studio')} />;
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            FNN Creative Lab
          </span>
          <nav className="flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => setMode('studio')}
              className="text-slate-900 underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Workspace Studio
            </button>
            <button
              type="button"
              onClick={() => setMode('portal')}
              className="hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              Portal Klien
            </button>
          </nav>
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setMode('portal')}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              Ajukan Proyek Baru
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-10 px-6 py-12 lg:grid-cols-12 lg:items-center">
        <div className="space-y-5 lg:col-span-6">
          <p className="text-xs font-medium text-slate-500">
            Raya Kreatif Studio · Raya Kreatif Innovation
          </p>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-slate-900 md:text-4xl [text-wrap:balance]">
            Sistem Manajemen Proyek Editing &amp; Operasional Studio
          </h1>
          <p className="text-base leading-relaxed text-slate-600">
            Kelola pipeline 9 status proyek, penjadwalan kru anti-bentrok, tahapan produksi, versi deliverable, catatan revisi, kendala lapangan, PO, pembayaran, hingga 10 analitik SQL dalam satu sistem terintegrasi.
          </p>
          <div className="grid grid-cols-3 gap-4 border-t border-slate-200 pt-6">
            <div>
              <div className="font-mono text-xl font-semibold text-slate-900 tabular-nums">21</div>
              <div className="text-xs text-slate-500">Entitas Relasional</div>
            </div>
            <div>
              <div className="font-mono text-xl font-semibold text-slate-900 tabular-nums">9</div>
              <div className="text-xs text-slate-500">Status Pipeline</div>
            </div>
            <div>
              <div className="font-mono text-xl font-semibold text-slate-900 tabular-nums">10</div>
              <div className="text-xs text-slate-500">SQL Mission Objectives</div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 md:p-8">
            <div className="mb-6 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700">
                <Lock className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  {needsSetup ? 'Aktivasi Awal Workspace Owner' : 'Masuk ke Workspace Studio'}
                </h2>
                <p className="text-xs text-slate-500">
                  {needsSetup
                    ? `Tetapkan kata sandi awal untuk akun ${ownerEmail}`
                    : 'Gunakan email atau username akun FNN Creative Lab'}
                </p>
              </div>
            </div>

            {error && (
              <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
                {error}
              </div>
            )}

            {needsSetup ? (
              <form onSubmit={handleBootstrap} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">Email Owner</label>
                  <input
                    type="text"
                    disabled
                    value={ownerEmail}
                    className="w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 font-mono text-sm text-slate-600"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">Nama Lengkap Owner</label>
                  <input
                    type="text"
                    required
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">Buat Kata Sandi (min. 6 karakter)</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={setupPassword}
                    onChange={(e) => setSetupPassword(e.target.value)}
                    placeholder="Masukkan kata sandi baru"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 transition-colors"
                >
                  {loading ? 'Mengaktivasi...' : 'Aktivasi & Masuk Dashboard'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">Email atau Username</label>
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="owner@fnnstudio.id"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">Kata Sandi</label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 transition-colors"
                >
                  {loading ? 'Memverifikasi...' : 'Masuk ke Studio'}
                </button>
              </form>
            )}

            <div className="mt-5 border-t border-slate-100 pt-4 text-xs text-slate-500">
              Klien yang ingin melihat paket layanan atau mengirim pesanan proyek baru dapat membuka{' '}
              <button
                type="button"
                onClick={() => setMode('portal')}
                className="font-medium text-blue-700 hover:underline"
              >
                Portal Pemesanan Klien
              </button>
              .
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

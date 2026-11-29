import { ArrowRight } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';
import {
  type AuthUser,
  formatDate,
  formatRupiah,
  type ProjectStatus,
  type ProjectSummary,
  STATUS_LABELS,
  STATUS_TEXT_CLASS,
} from '../types';

interface OverviewData {
  totalProjects: number;
  activeProjects: number;
  totalOmzet: number;
  totalPaid: number;
  outstandingBalance: number;
  openIssues: number;
  openRevisions: number;
  crewConflicts: number;
  statusBreakdown?: Array<{ status: ProjectStatus; count: number }>;
  recentLogs?: Array<{
    id: number;
    project_id: number;
    status_lama: ProjectStatus | null;
    status_baru: ProjectStatus;
    diubah_at: string;
    client_nama: string;
    pengubah_nama: string | null;
  }>;
}

interface OverviewViewProps {
  user: AuthUser;
  onSelectProject: (projectId: number) => void;
  onNavigateTab: (tab: 'projects' | 'analytics' | 'finance') => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({ user, onSelectProject, onNavigateTab }) => {
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiRequest<OverviewData>('/api/overview'),
      apiRequest<ProjectSummary[]>('/api/projects'),
    ])
      .then(([ov, projs]) => {
        setOverview(ov);
        setProjects(projs);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading || !overview) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white" />
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white" />
      </div>
    );
  }

  const activeProjectsList = projects.filter((p) => !['selesai', 'dibatalkan'].includes(p.status));

  return (
    <div className="space-y-8">
      {/* 4 KPI Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total Nilai Proyek</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatRupiah(overview.totalOmzet)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Dari {overview.totalProjects} proyek terdaftar</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Pembayaran Diterima</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
            {formatRupiah(overview.totalPaid)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Akumulasi seluruh termin masuk</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Sisa Tagihan (Piutang)</p>
          <p
            className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
              overview.outstandingBalance > 0 ? 'text-amber-700' : 'text-slate-900'
            }`}
          >
            {formatRupiah(overview.outstandingBalance)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Menunggu pelunasan klien</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Proyek Berjalan</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {overview.activeProjects}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {overview.openRevisions} revisi terbuka · {overview.openIssues} kendala aktif
          </p>
        </div>
      </div>

      {/* Main Split: Active Projects + Audit Log */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white lg:col-span-8">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">Proyek Aktif Studio</h2>
              <p className="text-xs text-slate-500">Pantau progres tahapan, deadline, dan sisa tagihan</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('projects')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
            >
              Semua Proyek
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {activeProjectsList.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">Tidak ada proyek aktif saat ini.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="px-5 py-3">Klien &amp; PO</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Deadline</th>
                    <th className="px-4 py-3 text-right">Tahap</th>
                    <th className="px-5 py-3 text-right">Sisa Bayar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeProjectsList.map((proj) => (
                    <tr
                      key={proj.id}
                      onClick={() => onSelectProject(proj.id)}
                      className="cursor-pointer hover:bg-slate-50 transition-colors"
                    >
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-slate-900">{proj.client_nama}</div>
                        <div className="font-mono text-xs text-slate-500">
                          #{proj.id} {proj.nomor_po ? `· ${proj.nomor_po}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={`text-xs ${STATUS_TEXT_CLASS[proj.status]}`}>
                          {STATUS_LABELS[proj.status]}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-slate-700 tabular-nums">
                        {formatDate(proj.deadline)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-700 tabular-nums">
                        {proj.tahap_selesai}/{proj.total_tahap}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-xs font-medium tabular-nums">
                        <span className={proj.sisa_bayar > 0 ? 'text-amber-700' : 'text-emerald-700'}>
                          {proj.sisa_bayar > 0 ? formatRupiah(proj.sisa_bayar) : 'Lunas'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Recent Status Audit Log */}
        <div className="rounded-xl border border-slate-200 bg-white lg:col-span-4">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="font-display text-base font-semibold text-slate-900">Riwayat Perubahan Status</h2>
            <p className="text-xs text-slate-500">Log audit otomatis dari tabel project_log</p>
          </div>
          {user.role === 'klien' ? (
            <div className="p-5 text-sm text-slate-500">
              Pilih proyek di samping untuk melihat deliverable dan status terbaru pesanan Anda.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {(overview.recentLogs || []).map((log) => (
                <div
                  key={log.id}
                  onClick={() => onSelectProject(log.project_id)}
                  className="cursor-pointer px-5 py-3.5 hover:bg-slate-50 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium text-slate-900">{log.client_nama}</span>
                    <span className="font-mono text-xs text-slate-400 shrink-0">#{log.project_id}</span>
                  </div>
                  <div className="mt-1 text-xs text-slate-600">
                    {log.status_lama ? `${STATUS_LABELS[log.status_lama]} → ` : 'Baru: '}
                    <span className={STATUS_TEXT_CLASS[log.status_baru]}>{STATUS_LABELS[log.status_baru]}</span>
                  </div>
                  <div className="mt-1 text-xs text-slate-400">
                    {log.pengubah_nama || 'Sistem / Website'} ·{' '}
                    <span className="font-mono tabular-nums">{log.diubah_at.slice(0, 16)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {user.role !== 'klien' && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-4">
          <div>
            <p className="text-sm font-medium text-slate-900">
              Status Pemeriksaan Jadwal &amp; Analitik Basis Data
            </p>
            <p className="text-xs text-slate-500">
              {overview.crewConflicts > 0
                ? `Terdeteksi ${overview.crewConflicts} bentrok jadwal kru aktif.`
                : 'Tidak ada bentrok jadwal kru pada proyek aktif saat ini.'}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigateTab('finance')}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
            >
              Lihat Buku Pembayaran
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('analytics')}
              className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
            >
              Buka 10 Mission Objectives
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

import { ExternalLink } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';
import { formatDate, formatRupiah, type ProjectSummary, STATUS_LABELS, STATUS_TEXT_CLASS } from '../types';

interface PaymentRow {
  id: number;
  project_id: number;
  jumlah: number;
  metode: string;
  tanggal_bayar: string;
  bukti: string | null;
  catatan: string | null;
  client_nama: string;
  nomor_po: string | null;
  pencatat_nama: string;
}

export const FinanceView: React.FC<{ onSelectProject: (id: number) => void }> = ({ onSelectProject }) => {
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiRequest<PaymentRow[]>('/api/payments'),
      apiRequest<ProjectSummary[]>('/api/projects'),
    ])
      .then(([pays, projs]) => {
        setPayments(pays);
        setProjects(projs);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white" />;
  }

  const totalTagihan = projects.reduce((s, p) => s + p.total_tagihan, 0);
  const totalMasuk = payments.reduce((s, p) => s + p.jumlah, 0);
  const totalSisa = projects.reduce((s, p) => s + p.sisa_bayar, 0);

  return (
    <div className="space-y-8">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total Tagihan Proyek</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">{formatRupiah(totalTagihan)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total Pembayaran Masuk</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">{formatRupiah(totalMasuk)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Sisa Piutang Belum Lunas</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-amber-700 tabular-nums">{formatRupiah(totalSisa)}</p>
        </div>
      </div>

      {/* Invoice Summary per Project */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="font-display text-base font-semibold text-slate-900">Rekap Tagihan &amp; Status PO per Proyek</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="px-5 py-3">Proyek &amp; Klien</th>
                <th className="px-4 py-3">No. PO</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Total Tagihan</th>
                <th className="px-4 py-3 text-right">Sudah Dibayar</th>
                <th className="px-5 py-3 text-right">Sisa Bayar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {projects.map((p) => (
                <tr
                  key={p.id}
                  onClick={() => onSelectProject(p.id)}
                  className="cursor-pointer hover:bg-slate-50 transition-colors"
                >
                  <td className="px-5 py-3.5">
                    <div className="font-medium text-slate-900">{p.client_nama}</div>
                    <div className="font-mono text-xs text-slate-500">Proyek #{p.id}</div>
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs text-slate-700">{p.nomor_po || '—'}</td>
                  <td className="px-4 py-3.5">
                    <span className={`text-xs ${STATUS_TEXT_CLASS[p.status]}`}>{STATUS_LABELS[p.status]}</span>
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums">{formatRupiah(p.total_tagihan)}</td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs text-emerald-700 tabular-nums">
                    {formatRupiah(p.total_dibayar)}
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono text-xs font-medium tabular-nums">
                    <span className={p.sisa_bayar > 0 ? 'text-amber-700' : 'text-emerald-700'}>
                      {p.sisa_bayar > 0 ? formatRupiah(p.sisa_bayar) : 'Lunas'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Payment Ledger */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="font-display text-base font-semibold text-slate-900">Buku Kas Pembayaran (payment)</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="px-5 py-3">Tanggal</th>
                <th className="px-4 py-3">Klien &amp; PO</th>
                <th className="px-4 py-3">Metode</th>
                <th className="px-4 py-3">Catatan &amp; Pencatat</th>
                <th className="px-4 py-3 text-right">Nominal</th>
                <th className="px-5 py-3 text-right">Bukti</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payments.map((pay) => (
                <tr key={pay.id}>
                  <td className="px-5 py-3.5 font-mono text-xs text-slate-700 tabular-nums">
                    {formatDate(pay.tanggal_bayar)}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="font-medium text-slate-900">{pay.client_nama}</div>
                    <div className="font-mono text-xs text-slate-500">
                      #{pay.project_id} {pay.nomor_po ? `· ${pay.nomor_po}` : ''}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs uppercase text-slate-700">{pay.metode}</td>
                  <td className="px-4 py-3.5 text-xs text-slate-600">
                    <div>{pay.catatan || 'Pembayaran proyek'}</div>
                    <div className="text-slate-400">Dicatat: {pay.pencatat_nama}</div>
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs font-semibold text-emerald-700 tabular-nums">
                    {formatRupiah(pay.jumlah)}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    {pay.bukti ? (
                      <a
                        href={pay.bukti}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
                      >
                        Lihat <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

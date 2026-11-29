import { ChevronDown, ChevronUp } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';
import { formatDate, formatRupiah, type ProjectStatus, STATUS_LABELS } from '../types';

interface MissionObjectivesPayload {
  checkDate: string;
  q41_arus_kas_bulanan: Array<{ bulan: string; jumlah_transaksi: number; total_pemasukan: number }>;
  q42_daftar_tagihan: Array<{
    project_id: number;
    klien: string;
    status: ProjectStatus;
    total_tagihan: number;
    total_dibayar: number;
    sisa_bayar: number;
  }>;
  q43_belum_lunas_deadline: Array<{
    project_id: number;
    klien: string;
    status: ProjectStatus;
    deadline: string;
    sisa_bayar: number;
  }>;
  q44_kru_tersedia: Array<{
    user_id: number;
    username: string;
    nama: string;
    role: string;
    tipe_kontrak: string;
    keahlian: string;
  }>;
  q45_paket_terlaris: Array<{
    paket_id: number;
    nama_paket: string;
    jenis_layanan: string;
    tipe: string;
    satuan: string;
    harga_dasar: number;
    kali_dipesan: number;
    total_kuantitas: number;
    total_omzet: number;
  }>;
  q46_klien_loyal: Array<{ client_id: number; nama_perusahaan: string; jumlah_proyek: number }>;
  q47_bentrok_kru: Array<{
    nama_kru: string;
    nama_lengkap: string;
    project_1: number;
    project_2: number;
    tanggal_bentrok: string;
  }>;
  q48_frekuensi_status: Array<{
    project_id: number;
    klien: string;
    status_saat_ini: ProjectStatus;
    frekuensi_ubah_status: number;
  }>;
  q49_akumulasi_pemasukan: Array<{
    payment_id: number;
    project_id: number;
    tanggal_bayar: string;
    metode: string;
    jumlah: number;
    akumulasi_pemasukan: number;
  }>;
  q410_proyek_prioritas: Array<{
    project_id: number;
    klien: string;
    status: ProjectStatus;
    total_nilai: number;
    rata_rata_nilai: number;
  }>;
}

export const AnalyticsView: React.FC = () => {
  const [data, setData] = useState<MissionObjectivesPayload | null>(null);
  const [checkDate, setCheckDate] = useState('2026-11-10');
  const [loading, setLoading] = useState(true);
  const [openSql, setOpenSql] = useState<Record<string, boolean>>({});

  const load = useCallback(async (dateVal: string) => {
    setLoading(true);
    try {
      const res = await apiRequest<MissionObjectivesPayload>(`/api/analytics/mission-objectives?date=${dateVal}`);
      setData(res);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(checkDate);
  }, [checkDate, load]);

  const toggleSql = (key: string) => setOpenSql((prev) => ({ ...prev, [key]: !prev[key] }));

  if (loading && !data) {
    return <div className="h-96 animate-pulse rounded-xl border border-slate-200 bg-white" />;
  }
  if (!data) return null;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="font-display text-lg font-semibold text-slate-900">10 SQL Mission Objectives — FNN Creative Lab</h2>
        <p className="mt-1 text-sm text-slate-600">
          Seluruh analitik berikut dijalankan langsung melalui query SQL terparameterisasi pada basis data studio secara real-time.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* 4.1 Arus Kas Bulanan */}
        <QueryCard
          id="4.1"
          title="4.1 Melacak Arus Kas Bulanan"
          sql={`SELECT DATE_TRUNC('month', tanggal_bayar) AS bulan, COUNT(id) AS jumlah_transaksi, SUM(jumlah) AS total_pemasukan FROM payment GROUP BY 1 ORDER BY bulan DESC;`}
          isOpen={Boolean(openSql['4.1'])}
          onToggle={() => toggleSql('4.1')}
        >
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2">Bulan</th>
                <th className="py-2 text-right">Transaksi</th>
                <th className="py-2 text-right">Total Pemasukan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.q41_arus_kas_bulanan.map((r) => (
                <tr key={r.bulan}>
                  <td className="py-2 font-mono">{r.bulan}</td>
                  <td className="py-2 text-right font-mono tabular-nums">{r.jumlah_transaksi}</td>
                  <td className="py-2 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                    {formatRupiah(r.total_pemasukan)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </QueryCard>

        {/* 4.2 Daftar Tagihan per Proyek */}
        <QueryCard
          id="4.2"
          title="4.2 Daftar Tagihan per Proyek"
          sql={`SELECT p.id, k.nama_perusahaan, p.status, total_tagihan, total_dibayar, (total_tagihan - total_dibayar) AS sisa_bayar FROM project p ...`}
          isOpen={Boolean(openSql['4.2'])}
          onToggle={() => toggleSql('4.2')}
        >
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2">Klien</th>
                <th className="py-2 text-right">Tagihan</th>
                <th className="py-2 text-right">Dibayar</th>
                <th className="py-2 text-right">Sisa</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.q42_daftar_tagihan.map((r) => (
                <tr key={r.project_id}>
                  <td className="py-2 font-medium text-slate-900">
                    #{r.project_id} {r.klien}
                  </td>
                  <td className="py-2 text-right font-mono tabular-nums">{formatRupiah(r.total_tagihan)}</td>
                  <td className="py-2 text-right font-mono text-emerald-700 tabular-nums">{formatRupiah(r.total_dibayar)}</td>
                  <td className="py-2 text-right font-mono font-semibold text-amber-700 tabular-nums">
                    {formatRupiah(r.sisa_bayar)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </QueryCard>

        {/* 4.3 Proyek Belum Lunas Deadline <= 30 Hari */}
        <QueryCard
          id="4.3"
          title="4.3 Proyek Belum Lunas (Deadline ≤ 30 Hari)"
          sql={`SELECT p.id, k.nama_perusahaan, p.status, p.deadline, sisa_bayar FROM project p WHERE status NOT IN ('selesai','dibatalkan') AND deadline <= CURRENT_DATE + INTERVAL '30 days' AND total_tagihan > total_dibayar;`}
          isOpen={Boolean(openSql['4.3'])}
          onToggle={() => toggleSql('4.3')}
        >
          {data.q43_belum_lunas_deadline.length === 0 ? (
            <p className="py-3 text-xs text-slate-500">Tidak ada proyek belum lunas dengan deadline dalam 30 hari ke depan.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2">Proyek &amp; Klien</th>
                  <th className="py-2">Deadline</th>
                  <th className="py-2 text-right">Sisa Bayar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.q43_belum_lunas_deadline.map((r) => (
                  <tr key={r.project_id}>
                    <td className="py-2 font-medium text-slate-900">
                      #{r.project_id} {r.klien}
                    </td>
                    <td className="py-2 font-mono text-red-700 tabular-nums">{formatDate(r.deadline)}</td>
                    <td className="py-2 text-right font-mono font-semibold text-amber-700 tabular-nums">
                      {formatRupiah(r.sisa_bayar)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </QueryCard>

        {/* 4.4 Kru Tersedia pada Tanggal Tertentu */}
        <QueryCard
          id="4.4"
          title="4.4 Ketersediaan Kru / Freelancer"
          sql={`SELECT u.id, u.username, u.role, kr.tipe_kontrak, kr.keahlian FROM users u JOIN kru kr ON u.id = kr.user_id WHERE NOT EXISTS (SELECT 1 FROM project_crew pc JOIN project p ON pc.project_id = p.id WHERE pc.user_id = u.id AND p.tanggal_mulai = ?);`}
          isOpen={Boolean(openSql['4.4'])}
          onToggle={() => toggleSql('4.4')}
          headerRight={
            <input
              type="date"
              value={checkDate}
              onChange={(e) => setCheckDate(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-1 font-mono text-xs"
            />
          }
        >
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2">Kru</th>
                <th className="py-2">Kontrak</th>
                <th className="py-2">Keahlian</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.q44_kru_tersedia.map((r) => (
                <tr key={r.user_id}>
                  <td className="py-2 font-medium text-slate-900">
                    {r.nama} <span className="font-mono text-slate-400">(@{r.username})</span>
                  </td>
                  <td className="py-2 text-slate-600">{r.tipe_kontrak}</td>
                  <td className="py-2 text-slate-600">{r.keahlian}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </QueryCard>

        {/* 4.5 Paket Terlaris & Kontribusi Omzet */}
        <QueryCard
          id="4.5"
          title="4.5 Paket Terlaris &amp; Kontribusi Omzet"
          sql={`SELECT pk.id, jl.nama, COUNT(pi.id) AS kali_dipesan, SUM(pi.kuantitas) AS total_kuantitas, SUM(pi.kuantitas * pi.harga_satuan_snapshot) AS total_omzet FROM paket pk ... ORDER BY total_omzet DESC;`}
          isOpen={Boolean(openSql['4.5'])}
          onToggle={() => toggleSql('4.5')}
        >
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2">Paket</th>
                <th className="py-2 text-right">Order</th>
                <th className="py-2 text-right">Qty</th>
                <th className="py-2 text-right">Omzet</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.q45_paket_terlaris.map((r) => (
                <tr key={r.paket_id}>
                  <td className="py-2">
                    <div className="font-medium text-slate-900">{r.nama_paket}</div>
                    <div className="text-slate-400">{r.jenis_layanan}</div>
                  </td>
                  <td className="py-2 text-right font-mono tabular-nums">{r.kali_dipesan}x</td>
                  <td className="py-2 text-right font-mono tabular-nums">
                    {r.total_kuantitas} {r.satuan}
                  </td>
                  <td className="py-2 text-right font-mono font-semibold text-slate-900 tabular-nums">
                    {formatRupiah(r.total_omzet)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </QueryCard>

        {/* 4.9 Akumulasi Pemasukan Berjalan */}
        <QueryCard
          id="4.9"
          title="4.9 Akumulasi Pemasukan Berjalan (Window Function)"
          sql={`SELECT id, project_id, tanggal_bayar, metode, jumlah, SUM(jumlah) OVER (ORDER BY tanggal_bayar, id) AS akumulasi_pemasukan FROM payment;`}
          isOpen={Boolean(openSql['4.9'])}
          onToggle={() => toggleSql('4.9')}
        >
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2">Tanggal</th>
                <th className="py-2">Proyek</th>
                <th className="py-2 text-right">Masuk</th>
                <th className="py-2 text-right">Akumulasi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.q49_akumulasi_pemasukan.map((r) => (
                <tr key={r.payment_id}>
                  <td className="py-2 font-mono tabular-nums">{formatDate(r.tanggal_bayar)}</td>
                  <td className="py-2 font-mono">#{r.project_id} ({r.metode})</td>
                  <td className="py-2 text-right font-mono tabular-nums">{formatRupiah(r.jumlah)}</td>
                  <td className="py-2 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                    {formatRupiah(r.akumulasi_pemasukan)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </QueryCard>

        {/* 4.8 Proyek Sering Berpindah Status */}
        <QueryCard
          id="4.8"
          title="4.8 Frekuensi Perubahan Status Proyek (≥ 2x)"
          sql={`SELECT p.id, k.nama_perusahaan, p.status, COUNT(pl.id) AS frekuensi_ubah_status FROM project p JOIN project_log pl ON p.id = pl.project_id GROUP BY p.id HAVING COUNT(pl.id) >= 2 ORDER BY frekuensi_ubah_status DESC;`}
          isOpen={Boolean(openSql['4.8'])}
          onToggle={() => toggleSql('4.8')}
        >
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2">Proyek &amp; Klien</th>
                <th className="py-2">Status Kini</th>
                <th className="py-2 text-right">Perpindahan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.q48_frekuensi_status.map((r) => (
                <tr key={r.project_id}>
                  <td className="py-2 font-medium text-slate-900">
                    #{r.project_id} {r.klien}
                  </td>
                  <td className="py-2 text-slate-600">{STATUS_LABELS[r.status_saat_ini]}</td>
                  <td className="py-2 text-right font-mono font-semibold tabular-nums">{r.frekuensi_ubah_status}x</td>
                </tr>
              ))}
            </tbody>
          </table>
        </QueryCard>

        {/* 4.10 Proyek Prioritas Bernilai Besar */}
        <QueryCard
          id="4.10"
          title="4.10 Proyek Prioritas Bernilai di Atas Rata-Rata"
          sql={`WITH nilai_proyek AS (SELECT p.id, k.nama_perusahaan, SUM(pi.kuantitas * pi.harga_satuan_snapshot) AS total_nilai ...) SELECT * FROM nilai_proyek WHERE total_nilai > (SELECT AVG(total_nilai) FROM nilai_proyek);`}
          isOpen={Boolean(openSql['4.10'])}
          onToggle={() => toggleSql('4.10')}
        >
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2">Proyek &amp; Klien</th>
                <th className="py-2 text-right">Rata-rata</th>
                <th className="py-2 text-right">Nilai Proyek</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.q410_proyek_prioritas.map((r) => (
                <tr key={r.project_id}>
                  <td className="py-2 font-medium text-slate-900">
                    #{r.project_id} {r.klien}
                  </td>
                  <td className="py-2 text-right font-mono text-slate-400 tabular-nums">
                    {formatRupiah(r.rata_rata_nilai)}
                  </td>
                  <td className="py-2 text-right font-mono font-semibold text-blue-700 tabular-nums">
                    {formatRupiah(r.total_nilai)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </QueryCard>

        {/* 4.6 Loyalitas Klien */}
        <QueryCard
          id="4.6"
          title="4.6 Klien Loyal (Order > 1x)"
          sql={`SELECT k.id, k.nama_perusahaan, COUNT(p.id) AS jumlah_proyek FROM klien k JOIN project p ON k.id = p.client_id GROUP BY k.id HAVING COUNT(p.id) > 1;`}
          isOpen={Boolean(openSql['4.6'])}
          onToggle={() => toggleSql('4.6')}
        >
          {data.q46_klien_loyal.length === 0 ? (
            <p className="py-3 text-xs text-slate-500">
              Saat ini setiap klien pada data awal memiliki 1 proyek. Tambahkan proyek berulang untuk klien yang sama untuk melihat daftar klien loyal.
            </p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2">Perusahaan</th>
                  <th className="py-2 text-right">Jumlah Proyek</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.q46_klien_loyal.map((r) => (
                  <tr key={r.client_id}>
                    <td className="py-2 font-medium text-slate-900">{r.nama_perusahaan}</td>
                    <td className="py-2 text-right font-mono font-semibold tabular-nums">{r.jumlah_proyek}x</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </QueryCard>

        {/* 4.7 Deteksi Bentrok Jadwal Kru */}
        <QueryCard
          id="4.7"
          title="4.7 Deteksi Bentrok Jadwal Kru"
          sql={`SELECT u.username, p1.id AS project_1, p2.id AS project_2, p1.tanggal_mulai FROM project_crew pc1 JOIN project_crew pc2 ON pc1.user_id = pc2.user_id AND pc1.project_id < pc2.project_id ...`}
          isOpen={Boolean(openSql['4.7'])}
          onToggle={() => toggleSql('4.7')}
        >
          {data.q47_bentrok_kru.length === 0 ? (
            <p className="py-3 text-xs text-emerald-700 font-medium">
              Aman — tidak ada kru yang dijadwalkan bentrok di tanggal mulai yang sama pada proyek aktif.
            </p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2">Kru</th>
                  <th className="py-2">Konflik Proyek</th>
                  <th className="py-2 text-right">Tanggal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.q47_bentrok_kru.map((r, idx) => (
                  <tr key={idx}>
                    <td className="py-2 font-medium text-red-700">{r.nama_lengkap}</td>
                    <td className="py-2 font-mono">
                      #{r.project_1} &amp; #{r.project_2}
                    </td>
                    <td className="py-2 text-right font-mono tabular-nums">{formatDate(r.tanggal_bentrok)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </QueryCard>
      </div>
    </div>
  );
};

interface QueryCardProps {
  id: string;
  title: string;
  sql: string;
  isOpen: boolean;
  onToggle: () => void;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
}

const QueryCard: React.FC<QueryCardProps> = ({ title, sql, isOpen, onToggle, headerRight, children }) => (
  <div className="rounded-xl border border-slate-200 bg-white p-5">
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
      <h3 className="font-display text-sm font-semibold text-slate-900">{title}</h3>
      <div className="flex items-center gap-2">
        {headerRight}
        <button
          type="button"
          onClick={onToggle}
          className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 font-mono text-[11px] text-slate-600 hover:bg-slate-50"
        >
          SQL
          {isOpen ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        </button>
      </div>
    </div>
    {isOpen && (
      <pre className="mt-3 overflow-x-auto rounded-lg bg-slate-900 p-3 font-mono text-[11px] leading-relaxed text-slate-100">
        {sql}
      </pre>
    )}
    <div className="mt-3 overflow-x-auto">{children}</div>
  </div>
);

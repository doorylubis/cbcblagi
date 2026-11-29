import { ArrowLeft, Check, ExternalLink, Plus, Search, Trash2, X } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';
import {
  type AuthUser,
  type CatalogData,
  type ClientRow,
  formatDate,
  formatRupiah,
  PROJECT_STATUS_LIST,
  type ProjectDetailResponse,
  type ProjectStatus,
  type ProjectSummary,
  STATUS_LABELS,
  STATUS_TEXT_CLASS,
  type TeamUserRow,
} from '../types';

interface ProjectsViewProps {
  user: AuthUser;
  selectedProjectId: number | null;
  onSelectProject: (id: number | null) => void;
}

export const ProjectsView: React.FC<ProjectsViewProps> = ({ user, selectedProjectId, onSelectProject }) => {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'table' | 'kanban'>('table');

  // Create Modal
  const [showCreate, setShowCreate] = useState(false);
  const [clients, setClients] = useState<ClientRow[]>([]);
  const [catalog, setCatalog] = useState<CatalogData | null>(null);
  const [newClientId, setNewClientId] = useState<number>(1);
  const [newStatus, setNewStatus] = useState<ProjectStatus>('menunggu_konfirmasi');
  const [newLokasi, setNewLokasi] = useState('');
  const [newMulai, setNewMulai] = useState('');
  const [newSelesai, setNewSelesai] = useState('');
  const [newDeadline, setNewDeadline] = useState('');
  const [newPoNo, setNewPoNo] = useState('');
  const [newItems, setNewItems] = useState<Array<{ package_id: number; kuantitas: number }>>([]);
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (statusFilter !== 'all') qs.set('status', statusFilter);
      if (search.trim()) qs.set('search', search.trim());
      const rows = await apiRequest<ProjectSummary[]>(`/api/projects?${qs.toString()}`);
      setProjects(rows);
    } catch {
      setProjects([]);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const openCreateModal = async () => {
    setCreateError(null);
    setShowCreate(true);
    try {
      const [cl, cat] = await Promise.all([
        apiRequest<ClientRow[]>('/api/clients'),
        apiRequest<CatalogData>('/api/catalog'),
      ]);
      setClients(cl);
      setCatalog(cat);
      if (cl.length > 0) setNewClientId(cl[0].id);
      if (cat.packages.length > 0) setNewItems([{ package_id: cat.packages[0].id, kuantitas: 1 }]);
    } catch {
      // ignore
    }
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    setCreating(true);
    try {
      const res = await apiRequest<{ id: number }>('/api/projects', {
        method: 'POST',
        body: JSON.stringify({
          client_id: newClientId,
          status: newStatus,
          sumber: 'staff',
          lokasi: newLokasi,
          tanggal_mulai: newMulai || undefined,
          tanggal_selesai: newSelesai || undefined,
          deadline: newDeadline || undefined,
          nomor_po: newPoNo || undefined,
          items: newItems,
        }),
      });
      setShowCreate(false);
      setNewLokasi('');
      setNewPoNo('');
      await loadProjects();
      onSelectProject(res.id);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Gagal membuat proyek.');
    } finally {
      setCreating(false);
    }
  };

  if (selectedProjectId !== null) {
    return (
      <ProjectDetailWorkspace
        projectId={selectedProjectId}
        user={user}
        onBack={() => {
          onSelectProject(null);
          loadProjects();
        }}
      />
    );
  }

  const canManage = user.role === 'owner' || user.role === 'staff';

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari klien, lokasi, nomor PO..."
              className="w-64 rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'table' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tabel
            </button>
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'kanban' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Pipeline Status
            </button>
          </div>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Proyek Baru
          </button>
        )}
      </div>

      {/* Status Segmented Filter */}
      <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-white p-1.5">
        <button
          type="button"
          onClick={() => setStatusFilter('all')}
          className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
            statusFilter === 'all' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Semua ({projects.length})
        </button>
        {PROJECT_STATUS_LIST.map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              statusFilter === st ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {STATUS_LABELS[st]}
          </button>
        ))}
      </div>

      {/* Content */}
      {loading ? (
        <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
      ) : projects.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <p className="text-sm text-slate-600">Belum ada proyek yang cocok dengan filter saat ini.</p>
          {canManage && (
            <button
              type="button"
              onClick={openCreateModal}
              className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
            >
              Buat Proyek Pertama
            </button>
          )}
        </div>
      ) : viewMode === 'table' ? (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">ID &amp; Klien</th>
                  <th className="px-4 py-3">No. PO</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Lokasi &amp; Sumber</th>
                  <th className="px-4 py-3">Deadline</th>
                  <th className="px-4 py-3 text-right">Total Tagihan</th>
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
                      <div className="text-xs text-slate-500">
                        <span className="font-mono">#{p.id}</span> · {p.jumlah_kru} kru · {p.tahap_selesai}/{p.total_tahap} tahap
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-700">
                      {p.nomor_po || '—'}
                    </td>
                    <td className="px-4 py-3.5">
                      <span className={`text-xs ${STATUS_TEXT_CLASS[p.status]}`}>
                        {STATUS_LABELS[p.status]}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      <div>{p.lokasi || 'Studio'}</div>
                      <div className="text-slate-400">via {p.sumber}</div>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-700 tabular-nums">
                      {formatDate(p.deadline)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-900 tabular-nums">
                      {formatRupiah(p.total_tagihan)}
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
      ) : (
        <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-4">
          {PROJECT_STATUS_LIST.filter((s) => s !== 'dibatalkan').map((st) => {
            const items = projects.filter((p) => p.status === st);
            return (
              <div key={st} className="flex flex-col rounded-xl border border-slate-200 bg-white">
                <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                  <span className={`text-xs font-semibold ${STATUS_TEXT_CLASS[st]}`}>{STATUS_LABELS[st]}</span>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">{items.length}</span>
                </div>
                <div className="divide-y divide-slate-100">
                  {items.length === 0 ? (
                    <div className="p-4 text-xs text-slate-400">Kosong</div>
                  ) : (
                    items.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => onSelectProject(p.id)}
                        className="w-full p-4 text-left hover:bg-slate-50 transition-colors"
                      >
                        <div className="font-medium text-sm text-slate-900">{p.client_nama}</div>
                        <div className="mt-1 font-mono text-xs text-slate-500">
                          #{p.id} · {formatRupiah(p.total_tagihan)}
                        </div>
                        <div className="mt-1 text-xs text-slate-500">
                          Deadline {formatDate(p.deadline)}
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Project Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-slate-900">Tambah Proyek Baru</h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {createError && (
              <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
                {createError}
              </div>
            )}

            <form onSubmit={handleCreateProject} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Klien Pemesan *</label>
                  <select
                    value={newClientId}
                    onChange={(e) => setNewClientId(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nama_perusahaan}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Status Awal</label>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value as ProjectStatus)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {PROJECT_STATUS_LIST.map((s) => (
                      <option key={s} value={s}>
                        {STATUS_LABELS[s]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Lokasi Acara / Syuting</label>
                  <input
                    type="text"
                    value={newLokasi}
                    onChange={(e) => setNewLokasi(e.target.value)}
                    placeholder="Mis. Studio Ciracas / Site Proyek"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Nomor PO (Opsional)</label>
                  <input
                    type="text"
                    value={newPoNo}
                    onChange={(e) => setNewPoNo(e.target.value)}
                    placeholder="PO/KLIEN/2026/001"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Tanggal Mulai</label>
                  <input
                    type="date"
                    value={newMulai}
                    onChange={(e) => setNewMulai(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Tanggal Selesai</label>
                  <input
                    type="date"
                    value={newSelesai}
                    onChange={(e) => setNewSelesai(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Deadline Serah Hasil</label>
                  <input
                    type="date"
                    value={newDeadline}
                    onChange={(e) => setNewDeadline(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
              </div>

              <div className="border-t border-slate-200 pt-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">Item Paket Penawaran</span>
                  <button
                    type="button"
                    onClick={() =>
                      catalog &&
                      catalog.packages.length > 0 &&
                      setNewItems((prev) => [...prev, { package_id: catalog.packages[0].id, kuantitas: 1 }])
                    }
                    className="text-xs font-medium text-blue-700 hover:underline"
                  >
                    + Tambah Item
                  </button>
                </div>
                <div className="space-y-2">
                  {newItems.map((it, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <select
                        value={it.package_id}
                        onChange={(e) =>
                          setNewItems((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, package_id: Number(e.target.value) } : row))
                          )
                        }
                        className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                      >
                        {catalog?.packages.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.nama} ({formatRupiah(p.harga_dasar)}/{p.satuan})
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={0.5}
                        step={0.5}
                        value={it.kuantitas}
                        onChange={(e) =>
                          setNewItems((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, kuantitas: Number(e.target.value) } : row))
                          )
                        }
                        className="w-20 rounded-lg border border-slate-300 px-2 py-1.5 font-mono text-sm"
                      />
                      {newItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setNewItems((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1.5 text-slate-500 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {creating ? 'Menyimpan...' : 'Simpan Proyek'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

// ==================================================
// PROJECT DETAIL WORKSPACE
// ==================================================

interface ProjectDetailProps {
  projectId: number;
  user: AuthUser;
  onBack: () => void;
}

const ProjectDetailWorkspace: React.FC<ProjectDetailProps> = ({ projectId, user, onBack }) => {
  const [detail, setDetail] = useState<ProjectDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'ringkasan' | 'tahapan' | 'deliverable' | 'keuangan' | 'log'>('ringkasan');
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Auxiliary data for dropdowns
  const [catalog, setCatalog] = useState<CatalogData | null>(null);
  const [team, setTeam] = useState<TeamUserRow[]>([]);

  // Forms
  const [poNomor, setPoNomor] = useState('');
  const [poTanggal, setPoTanggal] = useState('');
  const [poLink, setPoLink] = useState('');

  const [addPkgId, setAddPkgId] = useState<number>(1);
  const [addQty, setAddQty] = useState<number>(1);

  const [crewUserId, setCrewUserId] = useState<number>(3);
  const [crewPeran, setCrewPeran] = useState('');

  const [newTahapNama, setNewTahapNama] = useState('');
  const [newTahapDeadline, setNewTahapDeadline] = useState('');

  const [delivJudul, setDelivJudul] = useState('');
  const [delivLink, setDelivLink] = useState('');
  const [delivTipe, setDelivTipe] = useState('video');
  const [delivTahap, setDelivTahap] = useState('Editing');
  const [delivTampil, setDelivTampil] = useState(true);

  const [revJenis, setRevJenis] = useState<'minor' | 'mayor'>('minor');
  const [revSumber, setRevSumber] = useState('');
  const [revItemText, setRevItemText] = useState('');

  const [kenKategori, setKenKategori] = useState<'teknis' | 'non_teknis'>('teknis');
  const [kenDeskripsi, setKenDeskripsi] = useState('');

  const [payJumlah, setPayJumlah] = useState('');
  const [payMetode, setPayMetode] = useState<'transfer' | 'qris' | 'tunai'>('transfer');
  const [payTanggal, setPayTanggal] = useState('2026-11-28');
  const [payBukti, setPayBukti] = useState('');
  const [payCatatan, setPayCatatan] = useState('');

  const loadDetail = useCallback(async () => {
    try {
      const data = await apiRequest<ProjectDetailResponse>(`/api/projects/${projectId}`);
      setDetail(data);
      if (data.po) {
        setPoNomor(data.po.nomor_po);
        setPoTanggal(data.po.tanggal_po);
        setPoLink(data.po.link_dokumen || '');
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal memuat proyek.');
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    loadDetail();
    if (user.role !== 'klien') {
      apiRequest<CatalogData>('/api/catalog').then((c) => {
        setCatalog(c);
        if (c.packages.length > 0) setAddPkgId(c.packages[0].id);
      }).catch(() => {});
      apiRequest<TeamUserRow[]>('/api/users').then((u) => {
        const crews = u.filter((m) => m.role === 'kru' || m.role === 'freelancer');
        setTeam(crews);
        if (crews.length > 0) setCrewUserId(crews[0].id);
      }).catch(() => {});
    }
  }, [loadDetail, user.role]);

  const runAction = async (fn: () => Promise<void>, successMessage?: string) => {
    setActionError(null);
    setActionNotice(null);
    try {
      await fn();
      await loadDetail();
      if (successMessage) setActionNotice(successMessage);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Operasi gagal.');
    }
  };

  if (loading || !detail) {
    return <div className="h-96 animate-pulse rounded-xl border border-slate-200 bg-white" />;
  }

  const { project, summary } = detail;
  const isStaffOrOwner = user.role === 'owner' || user.role === 'staff';
  const isInternal = user.role !== 'klien';

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali
          </button>
          <div>
            <h2 className="font-display text-xl font-semibold text-slate-900">
              Proyek #{project.id} — {project.client_nama}
            </h2>
            <p className="text-xs text-slate-500">
              {project.lokasi || 'Studio'} · Sumber: {project.sumber} · Deadline:{' '}
              <span className="font-mono tabular-nums">{formatDate(project.deadline)}</span>
            </p>
          </div>
        </div>

        {isInternal ? (
          <div className="flex items-center gap-2">
            <label className="text-xs font-medium text-slate-600">Status:</label>
            <select
              value={project.status}
              onChange={(e) =>
                runAction(
                  () =>
                    apiRequest(`/api/projects/${project.id}/status`, {
                      method: 'PATCH',
                      body: JSON.stringify({ status: e.target.value }),
                    }),
                  'Status proyek diperbarui dan dicatat ke project_log.'
                )
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900"
            >
              {PROJECT_STATUS_LIST.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <span className={`text-sm ${STATUS_TEXT_CLASS[project.status]}`}>{STATUS_LABELS[project.status]}</span>
        )}
      </div>

      {actionError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{actionError}</div>
      )}
      {actionNotice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {actionNotice}
        </div>
      )}

      {/* Financial Summary Strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Total Tagihan Penawaran</p>
          <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
            {formatRupiah(summary.total_tagihan)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Total Dibayar</p>
          <p className="mt-1 font-mono text-xl font-semibold text-emerald-700 tabular-nums">
            {formatRupiah(summary.total_dibayar)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Sisa Bayar</p>
          <p
            className={`mt-1 font-mono text-xl font-semibold tabular-nums ${
              summary.sisa_bayar > 0 ? 'text-amber-700' : 'text-emerald-700'
            }`}
          >
            {summary.sisa_bayar > 0 ? formatRupiah(summary.sisa_bayar) : 'Lunas'}
          </p>
        </div>
      </div>

      {/* Workspace Tabs */}
      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
        {(
          [
            { id: 'ringkasan', label: 'Penawaran & PO' },
            { id: 'tahapan', label: 'Tahapan & Kru' },
            { id: 'deliverable', label: 'Deliverable & Revisi' },
            { id: 'keuangan', label: 'Kendala & Pembayaran' },
            { id: 'log', label: 'Audit Log Status' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === t.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: PENAWARAN & PO */}
      {tab === 'ringkasan' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
            <h3 className="font-display text-base font-semibold text-slate-900">Item Penawaran (project_item)</h3>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="py-2">Paket</th>
                    <th className="py-2">Tipe</th>
                    <th className="py-2 text-right">Qty</th>
                    <th className="py-2 text-right">Harga Satuan</th>
                    <th className="py-2 text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {detail.items.map((it) => (
                    <tr key={it.id}>
                      <td className="py-3">
                        <div className="font-medium text-slate-900">{it.paket_nama}</div>
                        <div className="text-xs text-slate-500">{it.layanan_nama}</div>
                      </td>
                      <td className="py-3 text-xs text-slate-600">{it.tipe_item}</td>
                      <td className="py-3 text-right font-mono text-xs tabular-nums">
                        {it.kuantitas} {it.satuan}
                      </td>
                      <td className="py-3 text-right font-mono text-xs tabular-nums">
                        {formatRupiah(it.harga_satuan_snapshot)}
                      </td>
                      <td className="py-3 text-right font-mono text-xs font-medium tabular-nums">
                        {formatRupiah(it.subtotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {isStaffOrOwner && catalog && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(
                    () =>
                      apiRequest(`/api/projects/${project.id}/items`, {
                        method: 'POST',
                        body: JSON.stringify({ package_id: addPkgId, kuantitas: addQty }),
                      }),
                    'Item penawaran ditambahkan.'
                  );
                }}
                className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4"
              >
                <select
                  value={addPkgId}
                  onChange={(e) => setAddPkgId(Number(e.target.value))}
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                >
                  {catalog.packages.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nama} ({formatRupiah(p.harga_dasar)}/{p.satuan})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={0.5}
                  step={0.5}
                  value={addQty}
                  onChange={(e) => setAddQty(Number(e.target.value))}
                  className="w-20 rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
                >
                  + Item
                </button>
              </form>
            )}
          </div>

          <div className="space-y-6 lg:col-span-5">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="font-display text-base font-semibold text-slate-900">Purchase Order (PO)</h3>
              {detail.po && (
                <div className="mt-3 space-y-1 text-sm">
                  <div className="font-mono font-semibold text-slate-900">{detail.po.nomor_po}</div>
                  <div className="text-xs text-slate-500">Tanggal PO: {formatDate(detail.po.tanggal_po)}</div>
                  {detail.po.link_dokumen && (
                    <a
                      href={detail.po.link_dokumen}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
                    >
                      Buka Dokumen PO <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              )}

              {isStaffOrOwner && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    runAction(
                      () =>
                        apiRequest(`/api/projects/${project.id}/po`, {
                          method: 'POST',
                          body: JSON.stringify({
                            nomor_po: poNomor,
                            tanggal_po: poTanggal || undefined,
                            link_dokumen: poLink || undefined,
                          }),
                        }),
                      'Data PO disimpan.'
                    );
                  }}
                  className="mt-4 space-y-3 border-t border-slate-100 pt-4"
                >
                  <input
                    type="text"
                    required
                    value={poNomor}
                    onChange={(e) => setPoNomor(e.target.value)}
                    placeholder="Nomor PO (mis. PO/PHE/2026/089)"
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs"
                  />
                  <input
                    type="date"
                    value={poTanggal}
                    onChange={(e) => setPoTanggal(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs"
                  />
                  <input
                    type="url"
                    value={poLink}
                    onChange={(e) => setPoLink(e.target.value)}
                    placeholder="https://drive.google.com/..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                  <button
                    type="submit"
                    className="w-full rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800"
                  >
                    {detail.po ? 'Perbarui PO' : 'Terbitkan PO'}
                  </button>
                </form>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="font-display text-base font-semibold text-slate-900">Kontak Klien Terlibat</h3>
              <div className="mt-3 divide-y divide-slate-100">
                {detail.contacts.length === 0 ? (
                  <p className="text-xs text-slate-500">Belum ada kontak terhubung.</p>
                ) : (
                  detail.contacts.map((c, idx) => (
                    <div key={`${c.contact_id}-${idx}`} className="py-2.5 text-sm">
                      <div className="font-medium text-slate-900">{c.nama}</div>
                      <div className="text-xs text-slate-500">
                        {c.jabatan || 'PIC'} · Peran: {c.peran}
                      </div>
                      <div className="mt-0.5 font-mono text-xs text-slate-600">
                        {c.nomor_hp} {c.email ? `· ${c.email}` : ''}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: TAHAPAN & KRU */}
      {tab === 'tahapan' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="font-display text-base font-semibold text-slate-900">Tahapan Produksi (project_tahapan)</h3>
            <div className="mt-4 divide-y divide-slate-100">
              {detail.tahapan.length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada tahapan produksi.</p>
              ) : (
                detail.tahapan.map((t) => (
                  <div key={t.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="flex items-center gap-3">
                      {isInternal ? (
                        <button
                          type="button"
                          onClick={() =>
                            runAction(() =>
                              apiRequest(`/api/projects/${project.id}/tahapan/${t.id}`, {
                                method: 'PATCH',
                                body: JSON.stringify({ selesai: t.selesai !== 1 }),
                              })
                            )
                          }
                          className={`flex h-5 w-5 items-center justify-center rounded border ${
                            t.selesai === 1
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-slate-300 bg-white text-transparent'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                      <div>
                        <div className={`text-sm font-medium ${t.selesai === 1 ? 'text-slate-400 line-through' : 'text-slate-900'}`}>
                          {t.urutan}. {t.nama_tahap}
                        </div>
                        <div className="font-mono text-xs text-slate-500">
                          Deadline: {formatDate(t.deadline_tahap)}
                        </div>
                      </div>
                    </div>
                    <span className={`text-xs ${t.selesai === 1 ? 'text-emerald-700' : 'text-slate-500'}`}>
                      {t.selesai === 1 ? 'Selesai' : 'Berjalan'}
                    </span>
                  </div>
                ))
              )}
            </div>

            {isInternal && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(async () => {
                    await apiRequest(`/api/projects/${project.id}/tahapan`, {
                      method: 'POST',
                      body: JSON.stringify({
                        nama_tahap: newTahapNama,
                        urutan: detail.tahapan.length + 1,
                        deadline_tahap: newTahapDeadline || undefined,
                      }),
                    });
                    setNewTahapNama('');
                    setNewTahapDeadline('');
                  }, 'Tahap baru ditambahkan.');
                }}
                className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4"
              >
                <input
                  type="text"
                  required
                  value={newTahapNama}
                  onChange={(e) => setNewTahapNama(e.target.value)}
                  placeholder="Nama tahap (mis. Color Grading)"
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
                <input
                  type="date"
                  value={newTahapDeadline}
                  onChange={(e) => setNewTahapDeadline(e.target.value)}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                >
                  + Tahap
                </button>
              </form>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="font-display text-base font-semibold text-slate-900">Kru &amp; Freelancer Ditugaskan</h3>
            <div className="mt-4 divide-y divide-slate-100">
              {detail.crew.length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada kru ditugaskan.</p>
              ) : (
                detail.crew.map((c) => (
                  <div key={c.user_id} className="flex items-center justify-between gap-3 py-3">
                    <div>
                      <div className="text-sm font-medium text-slate-900">{c.nama}</div>
                      <div className="text-xs text-slate-500">
                        {c.peran} · {c.tipe_kontrak || c.role}
                      </div>
                    </div>
                    {isStaffOrOwner && (
                      <button
                        type="button"
                        onClick={() =>
                          runAction(() =>
                            apiRequest(`/api/projects/${project.id}/crew/${c.user_id}`, { method: 'DELETE' })
                          )
                        }
                        className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-red-700"
                        aria-label="Hapus kru"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>

            {isStaffOrOwner && team.length > 0 && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(async () => {
                    const res = await apiRequest<{ conflictWarning: string | null }>(`/api/projects/${project.id}/crew`, {
                      method: 'POST',
                      body: JSON.stringify({ user_id: crewUserId, peran: crewPeran }),
                    });
                    setCrewPeran('');
                    if (res.conflictWarning) {
                      setActionError(res.conflictWarning);
                    }
                  }, 'Kru ditugaskan ke proyek.');
                }}
                className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4"
              >
                <select
                  value={crewUserId}
                  onChange={(e) => setCrewUserId(Number(e.target.value))}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                >
                  {team.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nama} ({m.role})
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  value={crewPeran}
                  onChange={(e) => setCrewPeran(e.target.value)}
                  placeholder="Peran (mis. Editor Utama)"
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                >
                  Tugaskan
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: DELIVERABLE & REVISI */}
      {tab === 'deliverable' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="font-display text-base font-semibold text-slate-900">Deliverable &amp; Versi File</h3>
            <div className="mt-4 divide-y divide-slate-100">
              {detail.deliverables.length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada deliverable diunggah.</p>
              ) : (
                detail.deliverables.map((d) => (
                  <div key={d.id} className="flex items-start justify-between gap-3 py-3">
                    <div>
                      <div className="text-sm font-medium text-slate-900">
                        v{d.versi} · {d.judul}
                      </div>
                      <div className="text-xs text-slate-500">
                        Tipe: {d.tipe} · Tahap: {d.tahap} ·{' '}
                        {d.tampil_ke_klien === 1 ? 'Tampil ke klien' : 'Internal studio'}
                      </div>
                      <a
                        href={d.link}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
                      >
                        Buka Tautan File <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                    {isStaffOrOwner && (
                      <button
                        type="button"
                        onClick={() =>
                          runAction(() =>
                            apiRequest(`/api/projects/${project.id}/deliverables/${d.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({ tampil_ke_klien: d.tampil_ke_klien !== 1 }),
                            })
                          )
                        }
                        className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                      >
                        {d.tampil_ke_klien === 1 ? 'Sembunyikan' : 'Tampilkan ke Klien'}
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>

            {isInternal && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(async () => {
                    await apiRequest(`/api/projects/${project.id}/deliverables`, {
                      method: 'POST',
                      body: JSON.stringify({
                        judul: delivJudul,
                        link: delivLink,
                        tipe: delivTipe,
                        tahap: delivTahap,
                        tampil_ke_klien: delivTampil,
                      }),
                    });
                    setDelivJudul('');
                    setDelivLink('');
                  }, 'Deliverable ditambahkan.');
                }}
                className="mt-4 space-y-2.5 border-t border-slate-100 pt-4"
              >
                <input
                  type="text"
                  required
                  value={delivJudul}
                  onChange={(e) => setDelivJudul(e.target.value)}
                  placeholder="Judul deliverable (mis. Final Master Video)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
                <input
                  type="url"
                  required
                  value={delivLink}
                  onChange={(e) => setDelivLink(e.target.value)}
                  placeholder="https://drive.google.com/..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={delivTipe}
                    onChange={(e) => setDelivTipe(e.target.value)}
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  >
                    <option value="video">video</option>
                    <option value="foto">foto</option>
                    <option value="render">render</option>
                    <option value="file_final">file_final</option>
                  </select>
                  <input
                    type="text"
                    value={delivTahap}
                    onChange={(e) => setDelivTahap(e.target.value)}
                    placeholder="Tahap"
                    className="w-28 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                  <label className="flex items-center gap-1.5 text-xs text-slate-600">
                    <input
                      type="checkbox"
                      checked={delivTampil}
                      onChange={(e) => setDelivTampil(e.target.checked)}
                    />
                    Tampil ke klien
                  </label>
                  <button
                    type="submit"
                    className="ml-auto rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                  >
                    + Deliverable
                  </button>
                </div>
              </form>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="font-display text-base font-semibold text-slate-900">Catatan Revisi &amp; Poin Perbaikan</h3>
            <div className="mt-4 space-y-4">
              {detail.revisi.length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada catatan revisi.</p>
              ) : (
                detail.revisi.map((rev) => (
                  <div key={rev.id} className="border-b border-slate-100 pb-3 last:border-0">
                    <div className="text-xs font-medium text-slate-700">
                      Revisi {rev.jenis} · {formatDate(rev.tanggal)} · {rev.sumber_feedback}
                    </div>
                    <ul className="mt-2 space-y-1.5">
                      {rev.items.map((item) => (
                        <li key={item.id} className="flex items-center justify-between gap-2 text-sm">
                          <span className={item.status === 'selesai' ? 'text-slate-400 line-through' : 'text-slate-800'}>
                            {item.deskripsi}
                          </span>
                          {isInternal ? (
                            <button
                              type="button"
                              onClick={() =>
                                runAction(() =>
                                  apiRequest(`/api/revisi-items/${item.id}`, {
                                    method: 'PATCH',
                                    body: JSON.stringify({ status: item.status === 'selesai' ? 'terbuka' : 'selesai' }),
                                  })
                                )
                              }
                              className={`text-xs font-medium whitespace-nowrap ${
                                item.status === 'selesai' ? 'text-emerald-700' : 'text-amber-700'
                              }`}
                            >
                              {item.status === 'selesai' ? 'Selesai' : 'Tandai Selesai'}
                            </button>
                          ) : (
                            <span className="text-xs text-slate-500">{item.status}</span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))
              )}
            </div>

            {(isStaffOrOwner || user.role === 'klien') && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(async () => {
                    await apiRequest(`/api/projects/${project.id}/revisi`, {
                      method: 'POST',
                      body: JSON.stringify({
                        jenis: revJenis,
                        sumber_feedback: revSumber,
                        items: revItemText.split('\n').map((s) => s.trim()).filter(Boolean),
                      }),
                    });
                    setRevSumber('');
                    setRevItemText('');
                  }, 'Catatan revisi ditambahkan.');
                }}
                className="mt-4 space-y-2.5 border-t border-slate-100 pt-4"
              >
                <div className="flex gap-2">
                  <select
                    value={revJenis}
                    onChange={(e) => setRevJenis(e.target.value as 'minor' | 'mayor')}
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  >
                    <option value="minor">minor</option>
                    <option value="mayor">mayor</option>
                  </select>
                  <input
                    type="text"
                    required
                    value={revSumber}
                    onChange={(e) => setRevSumber(e.target.value)}
                    placeholder="Sumber feedback (mis. WhatsApp / Email Klien)"
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                </div>
                <textarea
                  rows={2}
                  required
                  value={revItemText}
                  onChange={(e) => setRevItemText(e.target.value)}
                  placeholder="Poin revisi (pisahkan baris baru untuk beberapa poin)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                >
                  + Catat Revisi
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: KENDALA & PEMBAYARAN */}
      {tab === 'keuangan' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="font-display text-base font-semibold text-slate-900">Kendala Produksi (kendala)</h3>
            <div className="mt-4 divide-y divide-slate-100">
              {detail.kendala.length === 0 ? (
                <p className="text-xs text-slate-500">Tidak ada kendala tercatat.</p>
              ) : (
                detail.kendala.map((k) => (
                  <div key={k.id} className="flex items-start justify-between gap-3 py-3">
                    <div>
                      <div className="text-xs text-slate-500">
                        {k.kategori === 'teknis' ? 'Teknis' : 'Non-Teknis'} · {formatDate(k.tanggal)}
                      </div>
                      <div className="mt-0.5 text-sm text-slate-900">{k.deskripsi}</div>
                    </div>
                    {isInternal && (
                      <button
                        type="button"
                        onClick={() =>
                          runAction(() =>
                            apiRequest(`/api/kendala/${k.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({ status: k.status === 'selesai' ? 'terbuka' : 'selesai' }),
                            })
                          )
                        }
                        className={`text-xs font-medium whitespace-nowrap ${
                          k.status === 'selesai' ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {k.status === 'selesai' ? 'Selesai' : 'Terbuka (Selesaikan)'}
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>

            {isInternal && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(async () => {
                    await apiRequest(`/api/projects/${project.id}/kendala`, {
                      method: 'POST',
                      body: JSON.stringify({ kategori: kenKategori, deskripsi: kenDeskripsi }),
                    });
                    setKenDeskripsi('');
                  }, 'Kendala dicatat.');
                }}
                className="mt-4 space-y-2.5 border-t border-slate-100 pt-4"
              >
                <div className="flex gap-2">
                  <select
                    value={kenKategori}
                    onChange={(e) => setKenKategori(e.target.value as 'teknis' | 'non_teknis')}
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  >
                    <option value="teknis">teknis</option>
                    <option value="non_teknis">non_teknis</option>
                  </select>
                  <input
                    type="text"
                    required
                    value={kenDeskripsi}
                    onChange={(e) => setKenDeskripsi(e.target.value)}
                    placeholder="Deskripsi kendala lapangan / teknis"
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                  >
                    + Kendala
                  </button>
                </div>
              </form>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="font-display text-base font-semibold text-slate-900">Riwayat Pembayaran (payment)</h3>
            <div className="mt-4 divide-y divide-slate-100">
              {detail.payments.length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada pembayaran dicatat.</p>
              ) : (
                detail.payments.map((pay) => (
                  <div key={pay.id} className="py-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-sm font-semibold text-emerald-700 tabular-nums">
                        {formatRupiah(pay.jumlah)}
                      </span>
                      <span className="font-mono text-xs text-slate-500 tabular-nums">
                        {formatDate(pay.tanggal_bayar)} · {pay.metode.toUpperCase()}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-slate-600">
                      {pay.catatan || 'Pembayaran proyek'} · Dicatat oleh {pay.pencatat_nama}
                    </div>
                    {pay.bukti && (
                      <a
                        href={pay.bukti}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
                      >
                        Bukti Bayar <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                ))
              )}
            </div>

            {isStaffOrOwner && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(async () => {
                    await apiRequest(`/api/projects/${project.id}/payments`, {
                      method: 'POST',
                      body: JSON.stringify({
                        jumlah: Number(payJumlah),
                        metode: payMetode,
                        tanggal_bayar: payTanggal,
                        bukti: payBukti || undefined,
                        catatan: payCatatan || undefined,
                      }),
                    });
                    setPayJumlah('');
                    setPayBukti('');
                    setPayCatatan('');
                  }, 'Pembayaran berhasil dicatat.');
                }}
                className="mt-4 space-y-2.5 border-t border-slate-100 pt-4"
              >
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="number"
                    required
                    min={1}
                    value={payJumlah}
                    onChange={(e) => setPayJumlah(e.target.value)}
                    placeholder="Nominal (Rp)"
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                  />
                  <select
                    value={payMetode}
                    onChange={(e) => setPayMetode(e.target.value as 'transfer' | 'qris' | 'tunai')}
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  >
                    <option value="transfer">transfer</option>
                    <option value="qris">qris</option>
                    <option value="tunai">tunai</option>
                  </select>
                  <input
                    type="date"
                    value={payTanggal}
                    onChange={(e) => setPayTanggal(e.target.value)}
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                  />
                </div>
                <input
                  type="url"
                  value={payBukti}
                  onChange={(e) => setPayBukti(e.target.value)}
                  placeholder="Link bukti bayar (https://...)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={payCatatan}
                    onChange={(e) => setPayCatatan(e.target.value)}
                    placeholder="Catatan (mis. DP 50% / Pelunasan)"
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
                  >
                    Catat Bayar
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: AUDIT LOG STATUS */}
      {tab === 'log' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="font-display text-base font-semibold text-slate-900">Riwayat Audit Status (project_log)</h3>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2">Waktu</th>
                  <th className="py-2">Status Lama</th>
                  <th className="py-2">Status Baru</th>
                  <th className="py-2">Diubah Oleh</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {detail.logs.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2.5 font-mono text-xs text-slate-600 tabular-nums">{l.diubah_at}</td>
                    <td className="py-2.5 text-xs text-slate-500">
                      {l.status_lama ? STATUS_LABELS[l.status_lama] : '— (Awal)'}
                    </td>
                    <td className="py-2.5 text-xs">
                      <span className={STATUS_TEXT_CLASS[l.status_baru]}>{STATUS_LABELS[l.status_baru]}</span>
                    </td>
                    <td className="py-2.5 text-xs text-slate-700">{l.pengubah_nama || 'Sistem / Website'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

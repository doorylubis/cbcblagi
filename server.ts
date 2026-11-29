import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  type AuthenticatedRequest,
  hashPassword,
  requireAuth,
  requireRoles,
  signToken,
  verifyEnvAdminPasscode,
  verifyPassword,
} from './server/auth.ts';
import { db, initDatabase } from './server/db.ts';

dotenv.config();
initDatabase();

const app = express();
app.use(express.json({ limit: '1mb' }));

const VALID_STATUSES = [
  'menunggu_konfirmasi',
  'meeting_konsep',
  'budgeting',
  'po_terbit',
  'produksi',
  'terkirim',
  'revisi',
  'selesai',
  'dibatalkan',
] as const;

const URL_REGEX = /^https?:\/\/[^\s]+$/i;
const PHONE_REGEX = /^\+?[0-9]{9,15}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isValidOptionalUrl(val: unknown): boolean {
  if (val === undefined || val === null || val === '') return true;
  return typeof val === 'string' && URL_REGEX.test(val.trim());
}

// ==========================================
// 1. AUTHENTICATION & BOOTSTRAP ROUTES
// ==========================================

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/auth/status', (_req, res) => {
  const owner = db.prepare("SELECT id, email, nama, password_hash FROM users WHERE role = 'owner' LIMIT 1").get() as
    | { id: number; email: string; nama: string; password_hash: string }
    | undefined;
  const envConfigured = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim() !== '');
  const needsSetup = !envConfigured && (!owner || !owner.password_hash);
  res.json({
    needsSetup,
    envConfigured,
    ownerEmail: owner?.email || 'owner@fnnstudio.id',
  });
});

app.post('/api/auth/bootstrap', (req, res) => {
  const envConfigured = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim() !== '');
  if (envConfigured) {
    res.status(403).json({ error: 'Setup otomatis dinonaktifkan karena ADMIN_PASSCODE sudah dikonfigurasi.' });
    return;
  }

  const { password, nama } = req.body as { password?: string; nama?: string };
  if (!password || typeof password !== 'string' || password.length < 6) {
    res.status(400).json({ error: 'Kata sandi minimal 6 karakter.' });
    return;
  }

  const owner = db.prepare("SELECT id, username, nama, email, role, unit_id, contact_id, password_hash FROM users WHERE role = 'owner' LIMIT 1").get() as
    | {
        id: number;
        username: string;
        nama: string;
        email: string;
        role: 'owner';
        unit_id: number | null;
        contact_id: number | null;
        password_hash: string;
      }
    | undefined;

  if (!owner) {
    res.status(404).json({ error: 'Akun owner tidak ditemukan.' });
    return;
  }
  if (owner.password_hash !== '') {
    res.status(409).json({ error: 'Akun owner sudah diaktivasi. Silakan masuk dengan kata sandi.' });
    return;
  }

  const nextName = typeof nama === 'string' && nama.trim().length > 0 ? nama.trim() : owner.nama;
  const hashed = hashPassword(password);

  const result = db
    .prepare("UPDATE users SET password_hash = ?, nama = ?, updated_at = datetime('now') WHERE id = ? AND password_hash = ''")
    .run(hashed, nextName, owner.id);

  if (result.changes === 0) {
    res.status(409).json({ error: 'Akun owner sudah diaktivasi.' });
    return;
  }

  const token = signToken(owner.id);
  res.json({
    token,
    user: {
      id: owner.id,
      username: owner.username,
      nama: nextName,
      email: owner.email,
      role: owner.role,
      unit_id: owner.unit_id,
      contact_id: owner.contact_id,
    },
  });
});

app.post('/api/auth/login', (req, res) => {
  const { identifier, password } = req.body as { identifier?: string; password?: string };
  if (!identifier || !password || typeof identifier !== 'string' || typeof password !== 'string') {
    res.status(400).json({ error: 'Email/username dan kata sandi wajib diisi.' });
    return;
  }

  const cleanId = identifier.trim().toLowerCase();
  const user = db
    .prepare(
      'SELECT id, username, nama, email, password_hash, role, unit_id, contact_id FROM users WHERE lower(email) = ? OR lower(username) = ?'
    )
    .get(cleanId, cleanId) as
    | {
        id: number;
        username: string;
        nama: string;
        email: string;
        password_hash: string;
        role: 'owner' | 'staff' | 'kru' | 'freelancer' | 'klien';
        unit_id: number | null;
        contact_id: number | null;
      }
    | undefined;

  if (!user) {
    res.status(401).json({ error: 'Kredensial tidak valid.' });
    return;
  }

  const envOk = user.role === 'owner' && verifyEnvAdminPasscode(password);
  const hashOk = user.password_hash ? verifyPassword(password, user.password_hash) : false;

  if (!envOk && !hashOk) {
    if (!user.password_hash && user.role !== 'owner') {
      res.status(401).json({ error: 'Akun ini belum memiliki kata sandi. Hubungi Owner untuk aktivasi akun.' });
      return;
    }
    res.status(401).json({ error: 'Email/username atau kata sandi salah.' });
    return;
  }

  const token = signToken(user.id);
  res.json({
    token,
    user: {
      id: user.id,
      username: user.username,
      nama: user.nama,
      email: user.email,
      role: user.role,
      unit_id: user.unit_id,
      contact_id: user.contact_id,
    },
  });
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.user });
});

// ==========================================
// 2. PUBLIC CLIENT PORTAL & SERVICE CATALOG
// ==========================================

app.get('/api/public/catalog', (_req, res) => {
  const units = db.prepare('SELECT id, nama, lokasi FROM unit_bisnis ORDER BY id').all();
  const services = db
    .prepare(
      `SELECT jl.id, jl.unit_id, jl.kode, jl.nama, ub.nama AS unit_nama
       FROM jenis_layanan jl
       JOIN unit_bisnis ub ON jl.unit_id = ub.id
       ORDER BY jl.id`
    )
    .all();
  const packages = db
    .prepare(
      `SELECT pk.id, pk.jenis_layanan_id, pk.nama, pk.harga_dasar, pk.satuan, pk.tipe, pk.deskripsi,
              jl.nama AS layanan_nama, jl.unit_id, ub.nama AS unit_nama
       FROM paket pk
       JOIN jenis_layanan jl ON pk.jenis_layanan_id = jl.id
       JOIN unit_bisnis ub ON jl.unit_id = ub.id
       WHERE pk.is_active = 1
       ORDER BY pk.tipe DESC, pk.id ASC`
    )
    .all();

  res.json({ units, services, packages });
});

app.post('/api/public/orders', (req, res) => {
  const {
    nama_perusahaan,
    alamat,
    nama_kontak,
    jabatan,
    nomor_hp,
    email,
    lokasi,
    tanggal_mulai,
    deadline,
    items,
  } = req.body as {
    nama_perusahaan?: string;
    alamat?: string;
    nama_kontak?: string;
    jabatan?: string;
    nomor_hp?: string;
    email?: string;
    lokasi?: string;
    tanggal_mulai?: string;
    deadline?: string;
    items?: Array<{ package_id: number; kuantitas: number }>;
  };

  if (!nama_perusahaan || !nama_perusahaan.trim()) {
    res.status(400).json({ error: 'Nama perusahaan atau nama pemesan wajib diisi.' });
    return;
  }
  if (!nama_kontak || !nama_kontak.trim()) {
    res.status(400).json({ error: 'Nama kontak PIC wajib diisi.' });
    return;
  }
  if (!nomor_hp || !PHONE_REGEX.test(nomor_hp.trim())) {
    res.status(400).json({ error: 'Nomor WhatsApp harus berupa 9–15 digit angka (boleh diawali +).' });
    return;
  }
  if (email && email.trim() && !EMAIL_REGEX.test(email.trim())) {
    res.status(400).json({ error: 'Format email tidak valid.' });
    return;
  }
  if (!Array.isArray(items) || items.length === 0) {
    res.status(400).json({ error: 'Pilih minimal satu paket layanan.' });
    return;
  }

  try {
    const createdProjectId = db.transaction(() => {
      const existingClient = db
        .prepare('SELECT id FROM client WHERE lower(nama_perusahaan) = lower(?) LIMIT 1')
        .get(nama_perusahaan.trim()) as { id: number } | undefined;

      const clientId = existingClient
        ? existingClient.id
        : Number(
            db
              .prepare('INSERT INTO client (nama_perusahaan, alamat, sumber) VALUES (?, ?, ?)')
              .run(nama_perusahaan.trim(), alamat?.trim() || null, 'website').lastInsertRowid
          );

      let contactId: number;
      const cleanEmail = email?.trim() || null;
      if (cleanEmail) {
        const existingContact = db.prepare('SELECT id FROM contact WHERE lower(email) = lower(?) LIMIT 1').get(cleanEmail) as
          | { id: number }
          | undefined;
        if (existingContact) {
          contactId = existingContact.id;
        } else {
          contactId = Number(
            db
              .prepare('INSERT INTO contact (client_id, nama, jabatan, nomor_hp, email) VALUES (?, ?, ?, ?, ?)')
              .run(clientId, nama_kontak.trim(), jabatan?.trim() || null, nomor_hp.trim(), cleanEmail).lastInsertRowid
          );
        }
      } else {
        contactId = Number(
          db
            .prepare('INSERT INTO contact (client_id, nama, jabatan, nomor_hp, email) VALUES (?, ?, ?, ?, ?)')
            .run(clientId, nama_kontak.trim(), jabatan?.trim() || null, nomor_hp.trim(), null).lastInsertRowid
        );
      }

      const projectId = Number(
        db
          .prepare(
            `INSERT INTO project (client_id, dibuat_oleh, status, sumber, lokasi, tanggal_mulai, deadline)
             VALUES (?, NULL, 'menunggu_konfirmasi', 'website', ?, ?, ?)`
          )
          .run(clientId, lokasi?.trim() || null, tanggal_mulai || null, deadline || null).lastInsertRowid
      );

      db.prepare("INSERT INTO project_contact (project_id, contact_id, peran) VALUES (?, ?, 'pic')").run(projectId, contactId);

      const getPkg = db.prepare('SELECT id, jenis_layanan_id, harga_dasar, tipe, is_active FROM paket WHERE id = ?');
      const insertItem = db.prepare(
        'INSERT INTO project_item (project_id, package_id, tipe_item, kuantitas, harga_satuan_snapshot) VALUES (?, ?, ?, ?, ?)'
      );
      const getTemplates = db.prepare(
        'SELECT nama_tahap, urutan FROM tahapan_template WHERE jenis_layanan_id = ? ORDER BY urutan ASC'
      );
      const insertTahap = db.prepare(
        'INSERT INTO project_tahapan (project_id, nama_tahap, urutan, selesai) VALUES (?, ?, ?, 0)'
      );

      let seededStages = false;
      for (const item of items) {
        const pkg = getPkg.get(item.package_id) as
          | { id: number; jenis_layanan_id: number; harga_dasar: number; tipe: 'utama' | 'tambahan'; is_active: number }
          | undefined;
        if (!pkg || pkg.is_active !== 1) {
          throw new Error('Paket layanan tidak ditemukan atau nonaktif.');
        }
        const qty = Number(item.kuantitas);
        if (!Number.isFinite(qty) || qty <= 0) {
          throw new Error('Kuantitas item harus lebih dari 0.');
        }
        insertItem.run(projectId, pkg.id, pkg.tipe, qty, pkg.harga_dasar);

        if (!seededStages && pkg.tipe === 'utama') {
          const templates = getTemplates.all(pkg.jenis_layanan_id) as Array<{ nama_tahap: string; urutan: number }>;
          for (const t of templates) {
            insertTahap.run(projectId, t.nama_tahap, t.urutan);
          }
          seededStages = true;
        }
      }

      db.prepare(
        "INSERT INTO project_log (project_id, status_lama, status_baru, diubah_oleh) VALUES (?, NULL, 'menunggu_konfirmasi', NULL)"
      ).run(projectId);

      return projectId;
    })();

    res.status(201).json({
      id: createdProjectId,
      message: 'Permintaan proyek berhasil dikirim. Tim studio kami akan segera mengonfirmasi pesanan Anda.',
    });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal mengirim pesanan.' });
  }
});

// ==========================================
// 3. PROTECTED STUDIO WORKSPACE ROUTES
// ==========================================

app.get('/api/overview', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  if (user.role === 'klien') {
    const clientContact = user.contact_id
      ? (db.prepare('SELECT client_id FROM contact WHERE id = ?').get(user.contact_id) as { client_id: number } | undefined)
      : undefined;
    const cid = clientContact?.client_id ?? -1;
    const myProjects = db
      .prepare(
        `SELECT p.id, p.status, p.lokasi, p.deadline,
                COALESCE((SELECT SUM(kuantitas * harga_satuan_snapshot) FROM project_item WHERE project_id = p.id), 0) AS total_tagihan,
                COALESCE((SELECT SUM(jumlah) FROM payment WHERE project_id = p.id), 0) AS total_dibayar
         FROM project p WHERE p.client_id = ?`
      )
      .all(cid) as Array<{ id: number; status: string; total_tagihan: number; total_dibayar: number }>;

    const totalTagihan = myProjects.reduce((acc, p) => acc + p.total_tagihan, 0);
    const totalDibayar = myProjects.reduce((acc, p) => acc + p.total_dibayar, 0);
    res.json({
      totalProjects: myProjects.length,
      activeProjects: myProjects.filter((p) => !['selesai', 'dibatalkan'].includes(p.status)).length,
      totalOmzet: totalTagihan,
      totalPaid: totalDibayar,
      outstandingBalance: totalTagihan - totalDibayar,
      openIssues: 0,
      openRevisions: 0,
      crewConflicts: 0,
    });
    return;
  }

  const stats = db
    .prepare(
      `SELECT
        (SELECT COUNT(*) FROM project) AS totalProjects,
        (SELECT COUNT(*) FROM project WHERE status NOT IN ('selesai', 'dibatalkan')) AS activeProjects,
        COALESCE((SELECT SUM(kuantitas * harga_satuan_snapshot) FROM project_item pi JOIN project p ON pi.project_id = p.id WHERE p.status <> 'dibatalkan'), 0) AS totalOmzet,
        COALESCE((SELECT SUM(jumlah) FROM payment), 0) AS totalPaid,
        (SELECT COUNT(*) FROM kendala WHERE status = 'terbuka') AS openIssues,
        (SELECT COUNT(*) FROM revisi_item WHERE status = 'terbuka') AS openRevisions`
    )
    .get() as {
    totalProjects: number;
    activeProjects: number;
    totalOmzet: number;
    totalPaid: number;
    openIssues: number;
    openRevisions: number;
  };

  const conflicts = db
    .prepare(
      `SELECT COUNT(*) AS cnt
       FROM project_crew pc1
       JOIN project_crew pc2 ON pc1.user_id = pc2.user_id AND pc1.project_id < pc2.project_id
       JOIN project p1 ON pc1.project_id = p1.id
       JOIN project p2 ON pc2.project_id = p2.id
       WHERE p1.tanggal_mulai IS NOT NULL
         AND p1.tanggal_mulai = p2.tanggal_mulai
         AND p1.status NOT IN ('selesai', 'dibatalkan')
         AND p2.status NOT IN ('selesai', 'dibatalkan')`
    )
    .get() as { cnt: number };

  const statusBreakdown = db
    .prepare('SELECT status, COUNT(*) AS count FROM project GROUP BY status')
    .all();

  const recentLogs = db
    .prepare(
      `SELECT pl.id, pl.project_id, pl.status_lama, pl.status_baru, pl.diubah_at,
              c.nama_perusahaan AS client_nama, u.nama AS pengubah_nama
       FROM project_log pl
       JOIN project p ON pl.project_id = p.id
       JOIN client c ON p.client_id = c.id
       LEFT JOIN users u ON pl.diubah_oleh = u.id
       ORDER BY pl.diubah_at DESC, pl.id DESC
       LIMIT 8`
    )
    .all();

  res.json({
    ...stats,
    outstandingBalance: stats.totalOmzet - stats.totalPaid,
    crewConflicts: conflicts.cnt,
    statusBreakdown,
    recentLogs,
  });
});

// Projects List
app.get('/api/projects', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  const statusFilter = typeof req.query.status === 'string' ? req.query.status : '';
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

  let whereClause = 'WHERE 1=1';
  const params: Array<string | number> = [];

  if (user.role === 'klien') {
    const contactRow = user.contact_id
      ? (db.prepare('SELECT client_id FROM contact WHERE id = ?').get(user.contact_id) as { client_id: number } | undefined)
      : undefined;
    whereClause += ' AND p.client_id = ?';
    params.push(contactRow?.client_id ?? -1);
  }

  if (statusFilter && VALID_STATUSES.includes(statusFilter as (typeof VALID_STATUSES)[number])) {
    whereClause += ' AND p.status = ?';
    params.push(statusFilter);
  }

  if (search) {
    whereClause += ' AND (lower(c.nama_perusahaan) LIKE ? OR lower(COALESCE(p.lokasi, \'\')) LIKE ? OR lower(COALESCE(po.nomor_po, \'\')) LIKE ?)';
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }

  const rows = db
    .prepare(
      `SELECT
        p.id, p.client_id, p.status, p.sumber, p.lokasi, p.tanggal_mulai, p.tanggal_selesai, p.deadline, p.dibuat_at,
        c.nama_perusahaan AS client_nama,
        po.nomor_po,
        COALESCE((SELECT SUM(kuantitas * harga_satuan_snapshot) FROM project_item WHERE project_id = p.id), 0) AS total_tagihan,
        COALESCE((SELECT SUM(jumlah) FROM payment WHERE project_id = p.id), 0) AS total_dibayar,
        (SELECT COUNT(*) FROM project_crew WHERE project_id = p.id) AS jumlah_kru,
        (SELECT COUNT(*) FROM project_tahapan WHERE project_id = p.id) AS total_tahap,
        (SELECT COUNT(*) FROM project_tahapan WHERE project_id = p.id AND selesai = 1) AS tahap_selesai,
        (SELECT COUNT(*) FROM kendala WHERE project_id = p.id AND status = 'terbuka') AS kendala_terbuka,
        (SELECT COUNT(*) FROM revisi_item ri JOIN revisi r ON ri.revisi_id = r.id WHERE r.project_id = p.id AND ri.status = 'terbuka') AS revisi_terbuka
       FROM project p
       JOIN client c ON p.client_id = c.id
       LEFT JOIN po ON po.project_id = p.id
       ${whereClause}
       ORDER BY p.id DESC`
    )
    .all(...params) as Array<Record<string, unknown>>;

  const enriched = rows.map((r) => ({
    ...r,
    sisa_bayar: Number(r.total_tagihan || 0) - Number(r.total_dibayar || 0),
  }));

  res.json(enriched);
});

// Create Project
app.post('/api/projects', requireAuth, requireRoles(['owner', 'staff']), (req: AuthenticatedRequest, res) => {
  const {
    client_id,
    status,
    sumber,
    lokasi,
    tanggal_mulai,
    tanggal_selesai,
    deadline,
    items,
    nomor_po,
    tanggal_po,
    link_dokumen,
  } = req.body as {
    client_id?: number;
    status?: string;
    sumber?: 'website' | 'staff';
    lokasi?: string;
    tanggal_mulai?: string;
    tanggal_selesai?: string;
    deadline?: string;
    items?: Array<{ package_id: number; kuantitas: number; harga_satuan_snapshot?: number }>;
    nomor_po?: string;
    tanggal_po?: string;
    link_dokumen?: string;
  };

  if (!client_id) {
    res.status(400).json({ error: 'Klien wajib dipilih.' });
    return;
  }
  if (tanggal_mulai && tanggal_selesai && tanggal_selesai < tanggal_mulai) {
    res.status(400).json({ error: 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai.' });
    return;
  }
  if (!isValidOptionalUrl(link_dokumen)) {
    res.status(400).json({ error: 'Link dokumen PO harus diawali http:// atau https://.' });
    return;
  }
  const initialStatus = status && VALID_STATUSES.includes(status as (typeof VALID_STATUSES)[number]) ? status : 'menunggu_konfirmasi';
  const projectSource = sumber === 'website' ? 'website' : 'staff';

  try {
    const projectId = db.transaction(() => {
      const pId = Number(
        db
          .prepare(
            `INSERT INTO project (client_id, dibuat_oleh, status, sumber, lokasi, tanggal_mulai, tanggal_selesai, deadline)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            client_id,
            req.user!.id,
            initialStatus,
            projectSource,
            lokasi?.trim() || null,
            tanggal_mulai || null,
            tanggal_selesai || null,
            deadline || null
          ).lastInsertRowid
      );

      const getPkg = db.prepare('SELECT id, jenis_layanan_id, harga_dasar, tipe FROM paket WHERE id = ?');
      const insertItem = db.prepare(
        'INSERT INTO project_item (project_id, package_id, tipe_item, kuantitas, harga_satuan_snapshot) VALUES (?, ?, ?, ?, ?)'
      );
      const getTemplates = db.prepare(
        'SELECT nama_tahap, urutan FROM tahapan_template WHERE jenis_layanan_id = ? ORDER BY urutan ASC'
      );
      const insertTahap = db.prepare(
        'INSERT INTO project_tahapan (project_id, nama_tahap, urutan, selesai) VALUES (?, ?, ?, 0)'
      );

      let seededStages = false;
      if (Array.isArray(items)) {
        for (const item of items) {
          const pkg = getPkg.get(item.package_id) as
            | { id: number; jenis_layanan_id: number; harga_dasar: number; tipe: 'utama' | 'tambahan' }
            | undefined;
          if (!pkg) throw new Error('Paket tidak ditemukan.');
          const qty = Number(item.kuantitas);
          if (!Number.isFinite(qty) || qty <= 0) throw new Error('Kuantitas item harus > 0.');
          const price =
            item.harga_satuan_snapshot !== undefined && Number(item.harga_satuan_snapshot) >= 0
              ? Number(item.harga_satuan_snapshot)
              : pkg.harga_dasar;
          insertItem.run(pId, pkg.id, pkg.tipe, qty, price);

          if (!seededStages && pkg.tipe === 'utama') {
            const templates = getTemplates.all(pkg.jenis_layanan_id) as Array<{ nama_tahap: string; urutan: number }>;
            for (const t of templates) {
              insertTahap.run(pId, t.nama_tahap, t.urutan);
            }
            seededStages = true;
          }
        }
      }

      const clientContacts = db.prepare('SELECT id FROM contact WHERE client_id = ? LIMIT 1').get(client_id) as
        | { id: number }
        | undefined;
      if (clientContacts) {
        db.prepare("INSERT INTO project_contact (project_id, contact_id, peran) VALUES (?, ?, 'pic')").run(pId, clientContacts.id);
      }

      if (nomor_po && nomor_po.trim()) {
        db.prepare('INSERT INTO po (project_id, nomor_po, tanggal_po, link_dokumen) VALUES (?, ?, ?, ?)').run(
          pId,
          nomor_po.trim(),
          tanggal_po || new Date().toISOString().slice(0, 10),
          link_dokumen?.trim() || null
        );
      }

      db.prepare('INSERT INTO project_log (project_id, status_lama, status_baru, diubah_oleh) VALUES (?, NULL, ?, ?)').run(
        pId,
        initialStatus,
        req.user!.id
      );

      return pId;
    })();

    res.status(201).json({ id: projectId });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal membuat proyek.' });
  }
});

// Project Detail
app.get('/api/projects/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const projectId = Number(req.params.id);
  if (!Number.isInteger(projectId) || projectId <= 0) {
    res.status(400).json({ error: 'ID proyek tidak valid.' });
    return;
  }

  const project = db
    .prepare(
      `SELECT p.*, c.nama_perusahaan AS client_nama, c.alamat AS client_alamat, u.nama AS pembuat_nama
       FROM project p
       JOIN client c ON p.client_id = c.id
       LEFT JOIN users u ON p.dibuat_oleh = u.id
       WHERE p.id = ?`
    )
    .get(projectId) as Record<string, unknown> | undefined;

  if (!project) {
    res.status(404).json({ error: 'Proyek tidak ditemukan.' });
    return;
  }

  if (req.user!.role === 'klien') {
    const contactRow = req.user!.contact_id
      ? (db.prepare('SELECT client_id FROM contact WHERE id = ?').get(req.user!.contact_id) as { client_id: number } | undefined)
      : undefined;
    if (!contactRow || contactRow.client_id !== project.client_id) {
      res.status(403).json({ error: 'Anda tidak memiliki akses ke proyek ini.' });
      return;
    }
  }

  const po = db.prepare('SELECT * FROM po WHERE project_id = ?').get(projectId) || null;
  const items = db
    .prepare(
      `SELECT pi.*, pk.nama AS paket_nama, pk.satuan, jl.nama AS layanan_nama,
              (pi.kuantitas * pi.harga_satuan_snapshot) AS subtotal
       FROM project_item pi
       JOIN paket pk ON pi.package_id = pk.id
       JOIN jenis_layanan jl ON pk.jenis_layanan_id = jl.id
       WHERE pi.project_id = ?
       ORDER BY pi.id ASC`
    )
    .all(projectId);

  const contacts = db
    .prepare(
      `SELECT pc.peran, ct.id AS contact_id, ct.nama, ct.jabatan, ct.nomor_hp, ct.email
       FROM project_contact pc
       JOIN contact ct ON pc.contact_id = ct.id
       WHERE pc.project_id = ?`
    )
    .all(projectId);

  const crew = db
    .prepare(
      `SELECT pc.user_id, pc.peran, u.username, u.nama, u.role, kr.tipe_kontrak, kr.keahlian
       FROM project_crew pc
       JOIN users u ON pc.user_id = u.id
       LEFT JOIN kru kr ON u.id = kr.user_id
       WHERE pc.project_id = ?`
    )
    .all(projectId);

  const tahapan = db
    .prepare('SELECT * FROM project_tahapan WHERE project_id = ? ORDER BY urutan ASC, id ASC')
    .all(projectId);

  let deliverables = db
    .prepare('SELECT * FROM deliverable WHERE project_id = ? ORDER BY versi DESC, id DESC')
    .all(projectId) as Array<{ tampil_ke_klien: number }>;

  if (req.user!.role === 'klien') {
    deliverables = deliverables.filter((d) => d.tampil_ke_klien === 1);
  }

  const revisiRows = db.prepare('SELECT * FROM revisi WHERE project_id = ? ORDER BY tanggal DESC, id DESC').all(projectId) as Array<{
    id: number;
  }>;
  const getRevItems = db.prepare('SELECT * FROM revisi_item WHERE revisi_id = ? ORDER BY id ASC');
  const revisi = revisiRows.map((r) => ({ ...r, items: getRevItems.all(r.id) }));

  const kendala = db.prepare('SELECT * FROM kendala WHERE project_id = ? ORDER BY tanggal DESC, id DESC').all(projectId);

  const payments = db
    .prepare(
      `SELECT pay.*, u.nama AS pencatat_nama
       FROM payment pay
       JOIN users u ON pay.dicatat_oleh = u.id
       WHERE pay.project_id = ?
       ORDER BY pay.tanggal_bayar DESC, pay.id DESC`
    )
    .all(projectId);

  const logs = db
    .prepare(
      `SELECT pl.*, u.nama AS pengubah_nama
       FROM project_log pl
       LEFT JOIN users u ON pl.diubah_oleh = u.id
       WHERE pl.project_id = ?
       ORDER BY pl.diubah_at DESC, pl.id DESC`
    )
    .all(projectId);

  const totalTagihan = (items as Array<{ subtotal: number }>).reduce((acc, i) => acc + i.subtotal, 0);
  const totalDibayar = (payments as Array<{ jumlah: number }>).reduce((acc, p) => acc + p.jumlah, 0);

  res.json({
    project,
    po,
    items,
    contacts,
    crew,
    tahapan,
    deliverables,
    revisi,
    kendala,
    payments,
    logs,
    summary: {
      total_tagihan: totalTagihan,
      total_dibayar: totalDibayar,
      sisa_bayar: totalTagihan - totalDibayar,
    },
  });
});

// Update Project Status (with project_log audit trail)
app.patch('/api/projects/:id/status', requireAuth, requireRoles(['owner', 'staff', 'kru', 'freelancer']), (req: AuthenticatedRequest, res) => {
  const projectId = Number(req.params.id);
  const { status } = req.body as { status?: string };
  if (!status || !VALID_STATUSES.includes(status as (typeof VALID_STATUSES)[number])) {
    res.status(400).json({ error: 'Status proyek tidak valid.' });
    return;
  }

  const current = db.prepare('SELECT id, status FROM project WHERE id = ?').get(projectId) as
    | { id: number; status: string }
    | undefined;
  if (!current) {
    res.status(404).json({ error: 'Proyek tidak ditemukan.' });
    return;
  }
  if (current.status === status) {
    res.json({ id: projectId, status });
    return;
  }

  db.transaction(() => {
    db.prepare('UPDATE project SET status = ? WHERE id = ?').run(status, projectId);
    db.prepare('INSERT INTO project_log (project_id, status_lama, status_baru, diubah_oleh) VALUES (?, ?, ?, ?)').run(
      projectId,
      current.status,
      status,
      req.user!.id
    );
  })();

  res.json({ id: projectId, status });
});

// Add Project Item
app.post('/api/projects/:id/items', requireAuth, requireRoles(['owner', 'staff']), (req, res) => {
  const projectId = Number(req.params.id);
  const { package_id, kuantitas } = req.body as { package_id?: number; kuantitas?: number };
  const pkg = db.prepare('SELECT id, harga_dasar, tipe FROM paket WHERE id = ?').get(package_id) as
    | { id: number; harga_dasar: number; tipe: 'utama' | 'tambahan' }
    | undefined;
  if (!pkg) {
    res.status(400).json({ error: 'Paket tidak ditemukan.' });
    return;
  }
  const qty = Number(kuantitas);
  if (!Number.isFinite(qty) || qty <= 0) {
    res.status(400).json({ error: 'Kuantitas harus lebih dari 0.' });
    return;
  }

  const info = db
    .prepare(
      'INSERT INTO project_item (project_id, package_id, tipe_item, kuantitas, harga_satuan_snapshot) VALUES (?, ?, ?, ?, ?)'
    )
    .run(projectId, pkg.id, pkg.tipe, qty, pkg.harga_dasar);
  res.status(201).json({ id: info.lastInsertRowid });
});

// Upsert PO
app.post('/api/projects/:id/po', requireAuth, requireRoles(['owner', 'staff']), (req, res) => {
  const projectId = Number(req.params.id);
  const { nomor_po, tanggal_po, link_dokumen } = req.body as {
    nomor_po?: string;
    tanggal_po?: string;
    link_dokumen?: string;
  };
  if (!nomor_po || !nomor_po.trim()) {
    res.status(400).json({ error: 'Nomor PO wajib diisi.' });
    return;
  }
  if (!isValidOptionalUrl(link_dokumen)) {
    res.status(400).json({ error: 'Link dokumen PO harus diawali http:// atau https://.' });
    return;
  }

  try {
    const existing = db.prepare('SELECT id FROM po WHERE project_id = ?').get(projectId) as { id: number } | undefined;
    if (existing) {
      db.prepare('UPDATE po SET nomor_po = ?, tanggal_po = ?, link_dokumen = ? WHERE project_id = ?').run(
        nomor_po.trim(),
        tanggal_po || new Date().toISOString().slice(0, 10),
        link_dokumen?.trim() || null,
        projectId
      );
      res.json({ id: existing.id });
    } else {
      const info = db
        .prepare('INSERT INTO po (project_id, nomor_po, tanggal_po, link_dokumen) VALUES (?, ?, ?, ?)')
        .run(projectId, nomor_po.trim(), tanggal_po || new Date().toISOString().slice(0, 10), link_dokumen?.trim() || null);
      res.status(201).json({ id: info.lastInsertRowid });
    }
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Nomor PO sudah digunakan.' });
  }
});

// Assign Crew
app.post('/api/projects/:id/crew', requireAuth, requireRoles(['owner', 'staff']), (req, res) => {
  const projectId = Number(req.params.id);
  const { user_id, peran } = req.body as { user_id?: number; peran?: string };
  if (!user_id || !peran || !peran.trim()) {
    res.status(400).json({ error: 'Kru dan peran wajib diisi.' });
    return;
  }

  try {
    db.prepare('INSERT INTO project_crew (project_id, user_id, peran) VALUES (?, ?, ?)').run(projectId, user_id, peran.trim());

    const proj = db.prepare('SELECT tanggal_mulai FROM project WHERE id = ?').get(projectId) as { tanggal_mulai: string | null } | undefined;
    let conflictWarning: string | null = null;
    if (proj?.tanggal_mulai) {
      const conflict = db
        .prepare(
          `SELECT p.id FROM project_crew pc
           JOIN project p ON pc.project_id = p.id
           WHERE pc.user_id = ? AND p.id <> ? AND p.tanggal_mulai = ? AND p.status NOT IN ('selesai', 'dibatalkan')`
        )
        .get(user_id, projectId, proj.tanggal_mulai) as { id: number } | undefined;
      if (conflict) {
        conflictWarning = `Perhatian: Kru ini juga terjadwal pada Proyek #${conflict.id} di tanggal ${proj.tanggal_mulai}.`;
      }
    }

    res.status(201).json({ ok: true, conflictWarning });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Kru sudah ditugaskan pada proyek ini.' });
  }
});

app.delete('/api/projects/:id/crew/:userId', requireAuth, requireRoles(['owner', 'staff']), (req, res) => {
  db.prepare('DELETE FROM project_crew WHERE project_id = ? AND user_id = ?').run(
    Number(req.params.id),
    Number(req.params.userId)
  );
  res.json({ ok: true });
});

// Tahapan
app.post('/api/projects/:id/tahapan', requireAuth, requireRoles(['owner', 'staff', 'kru', 'freelancer']), (req, res) => {
  const projectId = Number(req.params.id);
  const { nama_tahap, urutan, deadline_tahap } = req.body as {
    nama_tahap?: string;
    urutan?: number;
    deadline_tahap?: string;
  };
  if (!nama_tahap || !nama_tahap.trim()) {
    res.status(400).json({ error: 'Nama tahap wajib diisi.' });
    return;
  }
  const orderNum = Number(urutan) || 1;
  const info = db
    .prepare('INSERT INTO project_tahapan (project_id, nama_tahap, urutan, deadline_tahap, selesai) VALUES (?, ?, ?, ?, 0)')
    .run(projectId, nama_tahap.trim(), orderNum, deadline_tahap || null);
  res.status(201).json({ id: info.lastInsertRowid });
});

app.patch('/api/projects/:id/tahapan/:tahapanId', requireAuth, requireRoles(['owner', 'staff', 'kru', 'freelancer']), (req, res) => {
  const { selesai } = req.body as { selesai?: boolean };
  db.prepare('UPDATE project_tahapan SET selesai = ? WHERE id = ? AND project_id = ?').run(
    selesai ? 1 : 0,
    Number(req.params.tahapanId),
    Number(req.params.id)
  );
  res.json({ ok: true });
});

// Deliverables
app.post('/api/projects/:id/deliverables', requireAuth, requireRoles(['owner', 'staff', 'kru', 'freelancer']), (req, res) => {
  const projectId = Number(req.params.id);
  const { versi, judul, link, tipe, tahap, tampil_ke_klien } = req.body as {
    versi?: number;
    judul?: string;
    link?: string;
    tipe?: string;
    tahap?: string;
    tampil_ke_klien?: boolean;
  };

  if (!judul || !judul.trim()) {
    res.status(400).json({ error: 'Judul deliverable wajib diisi.' });
    return;
  }
  if (!link || !URL_REGEX.test(link.trim())) {
    res.status(400).json({ error: 'Tautan deliverable wajib berawalan http:// atau https://.' });
    return;
  }

  const maxRow = db.prepare('SELECT COALESCE(MAX(versi), 0) AS max_v FROM deliverable WHERE project_id = ?').get(projectId) as {
    max_v: number;
  };
  const nextVersion = Number(versi) > 0 ? Number(versi) : maxRow.max_v + 1;

  const info = db
    .prepare(
      'INSERT INTO deliverable (project_id, versi, judul, link, tipe, tahap, tampil_ke_klien) VALUES (?, ?, ?, ?, ?, ?, ?)'
    )
    .run(
      projectId,
      nextVersion,
      judul.trim(),
      link.trim(),
      tipe?.trim() || 'video',
      tahap?.trim() || 'Editing',
      tampil_ke_klien ? 1 : 0
    );

  res.status(201).json({ id: info.lastInsertRowid });
});

app.patch('/api/projects/:id/deliverables/:deliverableId', requireAuth, requireRoles(['owner', 'staff']), (req, res) => {
  const { tampil_ke_klien } = req.body as { tampil_ke_klien?: boolean };
  db.prepare('UPDATE deliverable SET tampil_ke_klien = ? WHERE id = ? AND project_id = ?').run(
    tampil_ke_klien ? 1 : 0,
    Number(req.params.deliverableId),
    Number(req.params.id)
  );
  res.json({ ok: true });
});

// Revisi & Revisi Items
app.post('/api/projects/:id/revisi', requireAuth, requireRoles(['owner', 'staff', 'klien']), (req, res) => {
  const projectId = Number(req.params.id);
  const { jenis, tanggal, sumber_feedback, items } = req.body as {
    jenis?: 'minor' | 'mayor';
    tanggal?: string;
    sumber_feedback?: string;
    items?: string[];
  };
  if (!sumber_feedback || !sumber_feedback.trim()) {
    res.status(400).json({ error: 'Sumber feedback wajib diisi.' });
    return;
  }

  const revisiId = db.transaction(() => {
    const rId = Number(
      db
        .prepare('INSERT INTO revisi (project_id, jenis, tanggal, sumber_feedback) VALUES (?, ?, ?, ?)')
        .run(
          projectId,
          jenis === 'mayor' ? 'mayor' : 'minor',
          tanggal || new Date().toISOString().slice(0, 10),
          sumber_feedback.trim()
        ).lastInsertRowid
    );

    if (Array.isArray(items)) {
      const insertItem = db.prepare("INSERT INTO revisi_item (revisi_id, deskripsi, status) VALUES (?, ?, 'terbuka')");
      for (const desc of items) {
        if (typeof desc === 'string' && desc.trim()) {
          insertItem.run(rId, desc.trim());
        }
      }
    }
    return rId;
  })();

  res.status(201).json({ id: revisiId });
});

app.patch('/api/revisi-items/:itemId', requireAuth, requireRoles(['owner', 'staff', 'kru', 'freelancer']), (req, res) => {
  const { status } = req.body as { status?: 'terbuka' | 'selesai' };
  const nextStatus = status === 'selesai' ? 'selesai' : 'terbuka';
  db.prepare('UPDATE revisi_item SET status = ? WHERE id = ?').run(nextStatus, Number(req.params.itemId));
  res.json({ ok: true });
});

// Kendala
app.post('/api/projects/:id/kendala', requireAuth, requireRoles(['owner', 'staff', 'kru', 'freelancer']), (req, res) => {
  const projectId = Number(req.params.id);
  const { kategori, deskripsi, tanggal } = req.body as {
    kategori?: 'teknis' | 'non_teknis';
    deskripsi?: string;
    tanggal?: string;
  };
  if (!deskripsi || !deskripsi.trim()) {
    res.status(400).json({ error: 'Deskripsi kendala wajib diisi.' });
    return;
  }
  const info = db
    .prepare("INSERT INTO kendala (project_id, kategori, deskripsi, tanggal, status) VALUES (?, ?, ?, ?, 'terbuka')")
    .run(
      projectId,
      kategori === 'non_teknis' ? 'non_teknis' : 'teknis',
      deskripsi.trim(),
      tanggal || new Date().toISOString().slice(0, 10)
    );
  res.status(201).json({ id: info.lastInsertRowid });
});

app.patch('/api/kendala/:kendalaId', requireAuth, requireRoles(['owner', 'staff', 'kru', 'freelancer']), (req, res) => {
  const { status } = req.body as { status?: 'terbuka' | 'selesai' };
  const nextStatus = status === 'selesai' ? 'selesai' : 'terbuka';
  db.prepare('UPDATE kendala SET status = ? WHERE id = ?').run(nextStatus, Number(req.params.kendalaId));
  res.json({ ok: true });
});

// Payments
app.get('/api/payments', requireAuth, requireRoles(['owner', 'staff']), (_req, res) => {
  const rows = db
    .prepare(
      `SELECT pay.*, p.status AS project_status, c.nama_perusahaan AS client_nama, po.nomor_po, u.nama AS pencatat_nama
       FROM payment pay
       JOIN project p ON pay.project_id = p.id
       JOIN client c ON p.client_id = c.id
       LEFT JOIN po ON po.project_id = p.id
       JOIN users u ON pay.dicatat_oleh = u.id
       ORDER BY pay.tanggal_bayar DESC, pay.id DESC`
    )
    .all();
  res.json(rows);
});

app.post('/api/projects/:id/payments', requireAuth, requireRoles(['owner', 'staff']), (req: AuthenticatedRequest, res) => {
  const projectId = Number(req.params.id);
  const { jumlah, metode, tanggal_bayar, bukti, catatan } = req.body as {
    jumlah?: number;
    metode?: 'qris' | 'transfer' | 'tunai';
    tanggal_bayar?: string;
    bukti?: string;
    catatan?: string;
  };

  const amount = Number(jumlah);
  if (!Number.isFinite(amount) || amount <= 0) {
    res.status(400).json({ error: 'Nominal pembayaran harus lebih dari 0.' });
    return;
  }
  if (!metode || !['qris', 'transfer', 'tunai'].includes(metode)) {
    res.status(400).json({ error: 'Metode pembayaran harus qris, transfer, atau tunai.' });
    return;
  }
  if (!isValidOptionalUrl(bukti)) {
    res.status(400).json({ error: 'Link bukti bayar harus berawalan http:// atau https://.' });
    return;
  }

  const info = db
    .prepare(
      'INSERT INTO payment (project_id, dicatat_oleh, jumlah, metode, tanggal_bayar, bukti, catatan) VALUES (?, ?, ?, ?, ?, ?, ?)'
    )
    .run(
      projectId,
      req.user!.id,
      amount,
      metode,
      tanggal_bayar || new Date().toISOString().slice(0, 10),
      bukti?.trim() || null,
      catatan?.trim() || null
    );
  res.status(201).json({ id: info.lastInsertRowid });
});

// Clients & Contacts
app.get('/api/clients', requireAuth, requireRoles(['owner', 'staff', 'kru', 'freelancer']), (_req, res) => {
  const clients = db
    .prepare(
      `SELECT c.*,
              (SELECT COUNT(*) FROM project p WHERE p.client_id = c.id) AS jumlah_proyek,
              COALESCE((
                SELECT SUM(pi.kuantitas * pi.harga_satuan_snapshot)
                FROM project p
                JOIN project_item pi ON p.id = pi.project_id
                WHERE p.client_id = c.id AND p.status <> 'dibatalkan'
              ), 0) AS total_nilai_proyek
       FROM client c
       ORDER BY c.id DESC`
    )
    .all() as Array<{ id: number }>;

  const getContacts = db.prepare('SELECT * FROM contact WHERE client_id = ? ORDER BY id ASC');
  const result = clients.map((c) => ({
    ...c,
    contacts: getContacts.all(c.id),
  }));
  res.json(result);
});

app.post('/api/clients', requireAuth, requireRoles(['owner', 'staff']), (req, res) => {
  const { nama_perusahaan, alamat, sumber, contact_nama, contact_jabatan, contact_hp, contact_email } = req.body as {
    nama_perusahaan?: string;
    alamat?: string;
    sumber?: string;
    contact_nama?: string;
    contact_jabatan?: string;
    contact_hp?: string;
    contact_email?: string;
  };

  if (!nama_perusahaan || !nama_perusahaan.trim()) {
    res.status(400).json({ error: 'Nama perusahaan klien wajib diisi.' });
    return;
  }
  if (contact_nama && (!contact_hp || !PHONE_REGEX.test(contact_hp.trim()))) {
    res.status(400).json({ error: 'Nomor HP kontak harus berupa 9–15 digit angka.' });
    return;
  }
  if (contact_email && contact_email.trim() && !EMAIL_REGEX.test(contact_email.trim())) {
    res.status(400).json({ error: 'Format email kontak tidak valid.' });
    return;
  }

  try {
    const clientId = db.transaction(() => {
      const cId = Number(
        db
          .prepare('INSERT INTO client (nama_perusahaan, alamat, sumber) VALUES (?, ?, ?)')
          .run(nama_perusahaan.trim(), alamat?.trim() || null, sumber?.trim() || 'staff').lastInsertRowid
      );

      if (contact_nama && contact_nama.trim()) {
        db.prepare('INSERT INTO contact (client_id, nama, jabatan, nomor_hp, email) VALUES (?, ?, ?, ?, ?)').run(
          cId,
          contact_nama.trim(),
          contact_jabatan?.trim() || null,
          contact_hp!.trim(),
          contact_email?.trim() || null
        );
      }
      return cId;
    })();
    res.status(201).json({ id: clientId });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal menambahkan klien.' });
  }
});

app.post('/api/clients/:id/contacts', requireAuth, requireRoles(['owner', 'staff']), (req, res) => {
  const clientId = Number(req.params.id);
  const { nama, jabatan, nomor_hp, email } = req.body as {
    nama?: string;
    jabatan?: string;
    nomor_hp?: string;
    email?: string;
  };
  if (!nama || !nama.trim()) {
    res.status(400).json({ error: 'Nama kontak wajib diisi.' });
    return;
  }
  if (!nomor_hp || !PHONE_REGEX.test(nomor_hp.trim())) {
    res.status(400).json({ error: 'Nomor WhatsApp harus 9–15 digit angka.' });
    return;
  }
  if (email && email.trim() && !EMAIL_REGEX.test(email.trim())) {
    res.status(400).json({ error: 'Format email tidak valid.' });
    return;
  }
  try {
    const info = db
      .prepare('INSERT INTO contact (client_id, nama, jabatan, nomor_hp, email) VALUES (?, ?, ?, ?, ?)')
      .run(clientId, nama.trim(), jabatan?.trim() || null, nomor_hp.trim(), email?.trim() || null);
    res.status(201).json({ id: info.lastInsertRowid });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Email kontak sudah terdaftar.' });
  }
});

// Catalog (Units, Services, Packages, Templates)
app.get('/api/catalog', requireAuth, (_req, res) => {
  const units = db.prepare('SELECT * FROM unit_bisnis ORDER BY id').all();
  const services = db
    .prepare(
      `SELECT jl.*, ub.nama AS unit_nama
       FROM jenis_layanan jl
       JOIN unit_bisnis ub ON jl.unit_id = ub.id
       ORDER BY jl.id`
    )
    .all();
  const packages = db
    .prepare(
      `SELECT pk.*, jl.nama AS layanan_nama, jl.unit_id, ub.nama AS unit_nama
       FROM paket pk
       JOIN jenis_layanan jl ON pk.jenis_layanan_id = jl.id
       JOIN unit_bisnis ub ON jl.unit_id = ub.id
       ORDER BY pk.id`
    )
    .all();
  const templates = db
    .prepare(
      `SELECT tt.*, jl.nama AS layanan_nama
       FROM tahapan_template tt
       JOIN jenis_layanan jl ON tt.jenis_layanan_id = jl.id
       ORDER BY tt.jenis_layanan_id, tt.urutan`
    )
    .all();

  res.json({ units, services, packages, templates });
});

app.post('/api/catalog/packages', requireAuth, requireRoles(['owner', 'staff']), (req, res) => {
  const { jenis_layanan_id, nama, harga_dasar, satuan, tipe, deskripsi } = req.body as {
    jenis_layanan_id?: number;
    nama?: string;
    harga_dasar?: number;
    satuan?: 'paket' | 'menit' | 'modul';
    tipe?: 'utama' | 'tambahan';
    deskripsi?: string;
  };
  if (!jenis_layanan_id || !nama || !nama.trim()) {
    res.status(400).json({ error: 'Jenis layanan dan nama paket wajib diisi.' });
    return;
  }
  const price = Number(harga_dasar);
  if (!Number.isFinite(price) || price <= 0) {
    res.status(400).json({ error: 'Harga dasar harus lebih dari 0.' });
    return;
  }

  const info = db
    .prepare('INSERT INTO paket (jenis_layanan_id, nama, harga_dasar, satuan, tipe, deskripsi, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)')
    .run(
      jenis_layanan_id,
      nama.trim(),
      price,
      satuan && ['paket', 'menit', 'modul'].includes(satuan) ? satuan : 'paket',
      tipe === 'tambahan' ? 'tambahan' : 'utama',
      deskripsi?.trim() || null
    );
  res.status(201).json({ id: info.lastInsertRowid });
});

app.patch('/api/catalog/packages/:id', requireAuth, requireRoles(['owner', 'staff']), (req, res) => {
  const { is_active, harga_dasar } = req.body as { is_active?: boolean; harga_dasar?: number };
  if (harga_dasar !== undefined) {
    const price = Number(harga_dasar);
    if (!Number.isFinite(price) || price <= 0) {
      res.status(400).json({ error: 'Harga dasar harus lebih dari 0.' });
      return;
    }
    db.prepare('UPDATE paket SET harga_dasar = ? WHERE id = ?').run(price, Number(req.params.id));
  }
  if (is_active !== undefined) {
    db.prepare('UPDATE paket SET is_active = ? WHERE id = ?').run(is_active ? 1 : 0, Number(req.params.id));
  }
  res.json({ ok: true });
});

// Team, Users, Staf & Kru
app.get('/api/users', requireAuth, requireRoles(['owner', 'staff', 'kru', 'freelancer']), (_req, res) => {
  const users = db
    .prepare(
      `SELECT u.id, u.username, u.nama, u.email, u.role, u.unit_id, u.contact_id,
              (u.password_hash <> '') AS has_password,
              ub.nama AS unit_nama,
              s.jabatan AS staf_jabatan,
              k.tipe_kontrak, k.keahlian,
              (SELECT COUNT(*) FROM project_crew pc JOIN project p ON pc.project_id = p.id WHERE pc.user_id = u.id AND p.status NOT IN ('selesai', 'dibatalkan')) AS proyek_aktif
       FROM users u
       LEFT JOIN unit_bisnis ub ON u.unit_id = ub.id
       LEFT JOIN staf s ON u.id = s.user_id
       LEFT JOIN kru k ON u.id = k.user_id
       ORDER BY u.id ASC`
    )
    .all();
  res.json(users);
});

app.post('/api/users', requireAuth, requireRoles(['owner']), (req, res) => {
  const { username, nama, email, password, role, unit_id, contact_id, jabatan, tipe_kontrak, keahlian } = req.body as {
    username?: string;
    nama?: string;
    email?: string;
    password?: string;
    role?: 'staff' | 'kru' | 'freelancer' | 'klien';
    unit_id?: number | null;
    contact_id?: number | null;
    jabatan?: string;
    tipe_kontrak?: 'internal' | 'freelance';
    keahlian?: string;
  };

  if (!username || !nama || !email || !password || !role) {
    res.status(400).json({ error: 'Username, nama, email, kata sandi, dan peran wajib diisi.' });
    return;
  }
  if (!EMAIL_REGEX.test(email.trim())) {
    res.status(400).json({ error: 'Format email tidak valid.' });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ error: 'Kata sandi minimal 6 karakter.' });
    return;
  }
  if (role === 'staff' && !unit_id) {
    res.status(400).json({ error: 'Staf wajib ditugaskan ke salah satu unit bisnis.' });
    return;
  }
  if (role === 'klien' && !contact_id) {
    res.status(400).json({ error: 'Akun klien wajib terhubung ke kontak klien.' });
    return;
  }

  try {
    const userId = db.transaction(() => {
      const hashed = hashPassword(password);
      const uId = Number(
        db
          .prepare(
            'INSERT INTO users (username, nama, email, password_hash, role, unit_id, contact_id) VALUES (?, ?, ?, ?, ?, ?, ?)'
          )
          .run(
            username.trim(),
            nama.trim(),
            email.trim().toLowerCase(),
            hashed,
            role,
            role === 'klien' ? null : unit_id || null,
            role === 'klien' ? contact_id : null
          ).lastInsertRowid
      );

      if (role === 'staff') {
        db.prepare('INSERT INTO staf (user_id, jabatan) VALUES (?, ?)').run(uId, jabatan?.trim() || 'Staf Operasional');
      } else if (role === 'kru' || role === 'freelancer') {
        db.prepare('INSERT INTO kru (user_id, tipe_kontrak, keahlian) VALUES (?, ?, ?)').run(
          uId,
          role === 'freelancer' ? 'freelance' : tipe_kontrak || 'internal',
          keahlian?.trim() || null
        );
      }

      return uId;
    })();

    res.status(201).json({ id: userId });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal membuat akun pengguna.' });
  }
});

app.patch('/api/users/:id/password', requireAuth, requireRoles(['owner']), (req, res) => {
  const targetId = Number(req.params.id);
  const { password } = req.body as { password?: string };
  if (!password || password.length < 6) {
    res.status(400).json({ error: 'Kata sandi minimal 6 karakter.' });
    return;
  }
  const hashed = hashPassword(password);
  db.prepare("UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?").run(hashed, targetId);
  res.json({ ok: true });
});

// ==========================================
// 4. ALL 10 SQL MISSION OBJECTIVES (PDF SECTION 4)
// ==========================================

app.get('/api/analytics/mission-objectives', requireAuth, requireRoles(['owner', 'staff', 'kru', 'freelancer']), (req, res) => {
  const checkDate = typeof req.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)
    ? req.query.date
    : '2026-11-10';

  // 4.1 Melacak arus kas bulanan
  const q41 = db
    .prepare(
      `SELECT strftime('%Y-%m', tanggal_bayar) AS bulan,
              COUNT(id) AS jumlah_transaksi,
              SUM(jumlah) AS total_pemasukan
       FROM payment
       GROUP BY strftime('%Y-%m', tanggal_bayar)
       ORDER BY bulan DESC`
    )
    .all();

  // 4.2 Daftar tagihan per proyek
  const q42 = db
    .prepare(
      `SELECT p.id AS project_id,
              c.nama_perusahaan AS klien,
              p.status,
              COALESCE(tagihan.total_tagihan, 0) AS total_tagihan,
              COALESCE(bayar.total_dibayar, 0) AS total_dibayar,
              (COALESCE(tagihan.total_tagihan, 0) - COALESCE(bayar.total_dibayar, 0)) AS sisa_bayar
       FROM project p
       JOIN client c ON p.client_id = c.id
       LEFT JOIN (
         SELECT project_id, SUM(kuantitas * harga_satuan_snapshot) AS total_tagihan
         FROM project_item
         GROUP BY project_id
       ) tagihan ON p.id = tagihan.project_id
       LEFT JOIN (
         SELECT project_id, SUM(jumlah) AS total_dibayar
         FROM payment
         GROUP BY project_id
       ) bayar ON p.id = bayar.project_id
       ORDER BY p.id`
    )
    .all();

  // 4.3 Proyek belum lunas dengan deadline <= 30 hari ke depan
  const q43 = db
    .prepare(
      `SELECT p.id AS project_id,
              c.nama_perusahaan AS klien,
              p.status,
              p.deadline,
              (
                (SELECT COALESCE(SUM(pi.kuantitas * pi.harga_satuan_snapshot), 0) FROM project_item pi WHERE pi.project_id = p.id)
                -
                (SELECT COALESCE(SUM(pay.jumlah), 0) FROM payment pay WHERE pay.project_id = p.id)
              ) AS sisa_bayar
       FROM project p
       JOIN client c ON p.client_id = c.id
       WHERE p.status NOT IN ('selesai', 'dibatalkan')
         AND p.deadline IS NOT NULL
         AND date(p.deadline) <= date('now', '+30 days')
         AND (
           (SELECT COALESCE(SUM(pi.kuantitas * pi.harga_satuan_snapshot), 0) FROM project_item pi WHERE pi.project_id = p.id)
           >
           (SELECT COALESCE(SUM(pay.jumlah), 0) FROM payment pay WHERE pay.project_id = p.id)
         )
       ORDER BY p.deadline ASC`
    )
    .all();

  // 4.4 Kru / freelancer yang tersedia pada tanggal tertentu
  const q44 = db
    .prepare(
      `SELECT u.id AS user_id,
              u.username,
              u.nama,
              u.role,
              kr.tipe_kontrak,
              kr.keahlian
       FROM users u
       JOIN kru kr ON u.id = kr.user_id
       WHERE u.role IN ('kru', 'freelancer')
         AND NOT EXISTS (
           SELECT 1
           FROM project_crew pc
           JOIN project p ON pc.project_id = p.id
           WHERE pc.user_id = u.id
             AND p.tanggal_mulai = ?
             AND p.status NOT IN ('selesai', 'dibatalkan')
         )
       ORDER BY u.id`
    )
    .all(checkDate);

  // 4.5 Menganalisis paket terlaris dan kontribusi omzet per paket
  const q45 = db
    .prepare(
      `SELECT pk.id AS paket_id,
              pk.nama AS nama_paket,
              jl.nama AS jenis_layanan,
              pk.tipe,
              pk.satuan,
              pk.harga_dasar,
              COUNT(pi.id) AS kali_dipesan,
              COALESCE(SUM(pi.kuantitas), 0) AS total_kuantitas,
              COALESCE(SUM(pi.kuantitas * pi.harga_satuan_snapshot), 0) AS total_omzet
       FROM paket pk
       JOIN jenis_layanan jl ON pk.jenis_layanan_id = jl.id
       LEFT JOIN project_item pi ON pk.id = pi.package_id
       GROUP BY pk.id, pk.nama, jl.nama, pk.tipe, pk.satuan, pk.harga_dasar
       ORDER BY total_omzet DESC`
    )
    .all();

  // 4.6 Mengecek klien yang order lebih dari 1x (mencari loyalitas)
  const q46 = db
    .prepare(
      `SELECT c.id AS client_id,
              c.nama_perusahaan,
              COUNT(p.id) AS jumlah_proyek
       FROM client c
       JOIN project p ON c.id = p.client_id
       GROUP BY c.id, c.nama_perusahaan
       HAVING COUNT(p.id) > 1`
    )
    .all();

  // 4.7 Deteksi bentrok jadwal kru
  const q47 = db
    .prepare(
      `SELECT u.username AS nama_kru,
              u.nama AS nama_lengkap,
              p1.id AS project_1,
              p2.id AS project_2,
              p1.tanggal_mulai AS tanggal_bentrok
       FROM project_crew pc1
       JOIN project_crew pc2
         ON pc1.user_id = pc2.user_id
         AND pc1.project_id < pc2.project_id
       JOIN project p1 ON pc1.project_id = p1.id
       JOIN project p2 ON pc2.project_id = p2.id
       JOIN users u ON pc1.user_id = u.id
       WHERE p1.tanggal_mulai IS NOT NULL
         AND p1.tanggal_mulai = p2.tanggal_mulai
         AND p1.status NOT IN ('selesai', 'dibatalkan')
         AND p2.status NOT IN ('selesai', 'dibatalkan')`
    )
    .all();

  // 4.8 Cek proyek mana yang sering berpindah status
  const q48 = db
    .prepare(
      `SELECT p.id AS project_id,
              c.nama_perusahaan AS klien,
              p.status AS status_saat_ini,
              COUNT(pl.id) AS frekuensi_ubah_status
       FROM project p
       JOIN client c ON p.client_id = c.id
       JOIN project_log pl ON p.id = pl.project_id
       GROUP BY p.id, c.nama_perusahaan, p.status
       HAVING COUNT(pl.id) >= 2
       ORDER BY frekuensi_ubah_status DESC`
    )
    .all();

  // 4.9 Akumulasi pemasukan berjalan dari waktu ke waktu
  const q49 = db
    .prepare(
      `SELECT id AS payment_id,
              project_id,
              tanggal_bayar,
              metode,
              jumlah,
              SUM(jumlah) OVER (ORDER BY tanggal_bayar, id) AS akumulasi_pemasukan
       FROM payment
       ORDER BY tanggal_bayar, id`
    )
    .all();

  // 4.10 Mengidentifikasi proyek prioritas bernilai besar
  const q410 = db
    .prepare(
      `WITH nilai_proyek AS (
         SELECT p.id AS project_id,
                c.nama_perusahaan AS klien,
                p.status,
                SUM(pi.kuantitas * pi.harga_satuan_snapshot) AS total_nilai
         FROM project p
         JOIN client c ON p.client_id = c.id
         JOIN project_item pi ON p.id = pi.project_id
         GROUP BY p.id, c.nama_perusahaan, p.status
       )
       SELECT *,
              (SELECT AVG(total_nilai) FROM nilai_proyek) AS rata_rata_nilai
       FROM nilai_proyek
       WHERE total_nilai > (SELECT AVG(total_nilai) FROM nilai_proyek)
       ORDER BY total_nilai DESC`
    )
    .all();

  res.json({
    checkDate,
    q41_arus_kas_bulanan: q41,
    q42_daftar_tagihan: q42,
    q43_belum_lunas_deadline: q43,
    q44_kru_tersedia: q44,
    q45_paket_terlaris: q45,
    q46_klien_loyal: q46,
    q47_bentrok_kru: q47,
    q48_frekuensi_status: q48,
    q49_akumulasi_pemasukan: q49,
    q410_proyek_prioritas: q410,
  });
});

// ==========================================
// 5. VITE MIDDLEWARE / STATIC SERVING
// ==========================================

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FNN Creative Lab server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();

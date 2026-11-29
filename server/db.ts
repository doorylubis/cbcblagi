import Database from 'better-sqlite3';
import path from 'path';

const dbPath = path.resolve(process.cwd(), 'fnn_studio.db');
export const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS unit_bisnis (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nama TEXT NOT NULL UNIQUE,
      lokasi TEXT
    );

    CREATE TABLE IF NOT EXISTS jenis_layanan (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      unit_id INTEGER NOT NULL REFERENCES unit_bisnis(id) ON DELETE RESTRICT,
      kode TEXT NOT NULL UNIQUE,
      nama TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tahapan_template (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      jenis_layanan_id INTEGER NOT NULL REFERENCES jenis_layanan(id) ON DELETE CASCADE,
      nama_tahap TEXT NOT NULL,
      urutan INTEGER NOT NULL CHECK (urutan > 0),
      UNIQUE (jenis_layanan_id, urutan)
    );

    CREATE TABLE IF NOT EXISTS paket (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      jenis_layanan_id INTEGER NOT NULL REFERENCES jenis_layanan(id) ON DELETE RESTRICT,
      nama TEXT NOT NULL,
      harga_dasar NUMERIC NOT NULL CHECK (harga_dasar > 0),
      satuan TEXT NOT NULL DEFAULT 'paket' CHECK (satuan IN ('paket', 'menit', 'modul')),
      tipe TEXT NOT NULL DEFAULT 'utama' CHECK (tipe IN ('utama', 'tambahan')),
      deskripsi TEXT,
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
    );

    CREATE TABLE IF NOT EXISTS client (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nama_perusahaan TEXT NOT NULL,
      alamat TEXT,
      sumber TEXT
    );

    CREATE TABLE IF NOT EXISTS contact (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_id INTEGER NOT NULL REFERENCES client(id) ON DELETE CASCADE,
      nama TEXT NOT NULL,
      jabatan TEXT,
      nomor_hp TEXT NOT NULL,
      email TEXT UNIQUE
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      nama TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL CHECK (role IN ('owner', 'staff', 'kru', 'freelancer', 'klien')),
      unit_id INTEGER REFERENCES unit_bisnis(id) ON DELETE RESTRICT,
      contact_id INTEGER UNIQUE REFERENCES contact(id) ON DELETE RESTRICT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      CHECK (role <> 'staff' OR unit_id IS NOT NULL),
      CHECK ((role = 'klien') = (contact_id IS NOT NULL))
    );

    CREATE TABLE IF NOT EXISTS staf (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      jabatan TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS kru (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      tipe_kontrak TEXT NOT NULL CHECK (tipe_kontrak IN ('internal', 'freelance')),
      keahlian TEXT
    );

    CREATE TABLE IF NOT EXISTS project (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_id INTEGER NOT NULL REFERENCES client(id) ON DELETE RESTRICT,
      dibuat_oleh INTEGER REFERENCES users(id) ON DELETE SET NULL,
      status TEXT NOT NULL DEFAULT 'menunggu_konfirmasi' CHECK (
        status IN (
          'menunggu_konfirmasi',
          'meeting_konsep',
          'budgeting',
          'po_terbit',
          'produksi',
          'terkirim',
          'revisi',
          'selesai',
          'dibatalkan'
        )
      ),
      sumber TEXT NOT NULL DEFAULT 'staff' CHECK (sumber IN ('website', 'staff')),
      lokasi TEXT,
      tanggal_mulai TEXT,
      tanggal_selesai TEXT,
      deadline TEXT,
      dibuat_at TEXT NOT NULL DEFAULT (datetime('now')),
      CHECK (tanggal_selesai IS NULL OR tanggal_mulai IS NULL OR tanggal_selesai >= tanggal_mulai)
    );

    CREATE TABLE IF NOT EXISTS project_item (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
      package_id INTEGER NOT NULL REFERENCES paket(id) ON DELETE RESTRICT,
      tipe_item TEXT NOT NULL DEFAULT 'utama' CHECK (tipe_item IN ('utama', 'tambahan')),
      kuantitas REAL NOT NULL DEFAULT 1 CHECK (kuantitas > 0),
      harga_satuan_snapshot REAL NOT NULL CHECK (harga_satuan_snapshot >= 0)
    );

    CREATE TABLE IF NOT EXISTS project_contact (
      project_id INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
      contact_id INTEGER NOT NULL REFERENCES contact(id) ON DELETE RESTRICT,
      peran TEXT NOT NULL CHECK (peran IN ('pic', 'pengambil_keputusan', 'pihak_lain')),
      PRIMARY KEY (project_id, contact_id, peran)
    );

    CREATE TABLE IF NOT EXISTS po (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL UNIQUE REFERENCES project(id) ON DELETE CASCADE,
      nomor_po TEXT NOT NULL UNIQUE,
      tanggal_po TEXT NOT NULL DEFAULT (date('now')),
      link_dokumen TEXT
    );

    CREATE TABLE IF NOT EXISTS project_crew (
      project_id INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      peran TEXT NOT NULL,
      PRIMARY KEY (project_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS project_tahapan (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
      nama_tahap TEXT NOT NULL,
      urutan INTEGER NOT NULL CHECK (urutan > 0),
      deadline_tahap TEXT,
      selesai INTEGER NOT NULL DEFAULT 0 CHECK (selesai IN (0, 1))
    );

    CREATE TABLE IF NOT EXISTS deliverable (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
      versi INTEGER NOT NULL CHECK (versi > 0),
      judul TEXT NOT NULL,
      link TEXT NOT NULL,
      tipe TEXT NOT NULL,
      tahap TEXT NOT NULL,
      tampil_ke_klien INTEGER NOT NULL DEFAULT 0 CHECK (tampil_ke_klien IN (0, 1))
    );

    CREATE TABLE IF NOT EXISTS revisi (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
      jenis TEXT NOT NULL CHECK (jenis IN ('minor', 'mayor')),
      tanggal TEXT NOT NULL DEFAULT (date('now')),
      sumber_feedback TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS revisi_item (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      revisi_id INTEGER NOT NULL REFERENCES revisi(id) ON DELETE CASCADE,
      deskripsi TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'terbuka' CHECK (status IN ('terbuka', 'selesai'))
    );

    CREATE TABLE IF NOT EXISTS kendala (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
      kategori TEXT NOT NULL CHECK (kategori IN ('teknis', 'non_teknis')),
      deskripsi TEXT NOT NULL,
      tanggal TEXT NOT NULL DEFAULT (date('now')),
      status TEXT NOT NULL DEFAULT 'terbuka' CHECK (status IN ('terbuka', 'selesai'))
    );

    CREATE TABLE IF NOT EXISTS payment (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL REFERENCES project(id) ON DELETE RESTRICT,
      dicatat_oleh INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      jumlah REAL NOT NULL CHECK (jumlah > 0),
      metode TEXT NOT NULL CHECK (metode IN ('qris', 'transfer', 'tunai')),
      tanggal_bayar TEXT NOT NULL DEFAULT (date('now')),
      bukti TEXT,
      catatan TEXT
    );

    CREATE TABLE IF NOT EXISTS project_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL REFERENCES project(id) ON DELETE CASCADE,
      status_lama TEXT CHECK (
        status_lama IS NULL OR status_lama IN (
          'menunggu_konfirmasi', 'meeting_konsep', 'budgeting', 'po_terbit',
          'produksi', 'terkirim', 'revisi', 'selesai', 'dibatalkan'
        )
      ),
      status_baru TEXT NOT NULL CHECK (
        status_baru IN (
          'menunggu_konfirmasi', 'meeting_konsep', 'budgeting', 'po_terbit',
          'produksi', 'terkirim', 'revisi', 'selesai', 'dibatalkan'
        )
      ),
      diubah_oleh INTEGER REFERENCES users(id) ON DELETE SET NULL,
      diubah_at TEXT NOT NULL DEFAULT (datetime('now')),
      CHECK (status_lama IS NOT status_baru)
    );
  `);

  const existingUnits = db.prepare('SELECT COUNT(*) as cnt FROM unit_bisnis').get() as { cnt: number };
  if (existingUnits.cnt === 0) {
    seedInitialData();
  }
}

function seedInitialData(): void {
  const tx = db.transaction(() => {
    // 1. unit_bisnis
    const insertUnit = db.prepare('INSERT INTO unit_bisnis (nama, lokasi) VALUES (?, ?)');
    insertUnit.run('Raya Kreatif Studio', 'Jl. Raya Ciracas No. 12, Jakarta Timur');
    insertUnit.run('Raya Kreatif Innovation', 'Jl. Raya Ciracas No. 12 (Lt. 2), Jakarta Timur');

    // 2. jenis_layanan
    const insertLayanan = db.prepare('INSERT INTO jenis_layanan (unit_id, kode, nama) VALUES (?, ?, ?)');
    insertLayanan.run(1, 'wedding_doc', 'Dokumentasi Foto & Video Wedding');
    insertLayanan.run(1, 'cetak_produk', 'Percetakan & Cetak Kanvas');
    insertLayanan.run(2, 'animasi_2d', 'Animasi 2D & Motion Graphic');
    insertLayanan.run(2, 'video_hsse', 'Produksi Video HSSE Korporat');
    insertLayanan.run(2, 'modul_lms', 'Pengembangan Modul E-Learning LMS');

    // 3. tahapan_template
    const insertTemplate = db.prepare('INSERT INTO tahapan_template (jenis_layanan_id, nama_tahap, urutan) VALUES (?, ?, ?)');
    insertTemplate.run(1, 'Briefing & Konsep Acara', 1);
    insertTemplate.run(1, 'Liputan Foto & Video Lapangan', 2);
    insertTemplate.run(1, 'Editing & Color Grading', 3);
    insertTemplate.run(3, 'Penyusunan Script & Storyboard', 1);
    insertTemplate.run(3, 'Ilustrasi Aset & Animasi 2D', 2);
    insertTemplate.run(3, 'Voice Over & Sound Mixing', 3);
    insertTemplate.run(4, 'Penyusunan Script & Storyboard', 1);
    insertTemplate.run(4, 'Syuting Lapangan & Voice Over', 2);
    insertTemplate.run(4, 'Editing, Grafis K3 & Mastering', 3);
    insertTemplate.run(5, 'Analisis Materi & Storyboard LMS', 1);
    insertTemplate.run(5, 'Produksi Interaktif & SCORM', 2);
    insertTemplate.run(5, 'QA Uji Kuis & Packaging', 3);

    // 4. paket (IDs 1..6 match project_item seed data from PDF)
    const insertPaket = db.prepare(
      'INSERT INTO paket (jenis_layanan_id, nama, harga_dasar, satuan, tipe, deskripsi, is_active) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    insertPaket.run(1, 'Paket Wedding Dokumentasi Lengkap', 5000000, 'paket', 'utama', 'Liputan akad & resepsi, 1 album kolase eksklusif, dan video highlight 5 menit.', 1);
    insertPaket.run(1, 'Paket Liputan Event Korporat', 4000000, 'paket', 'utama', 'Dokumentasi foto dan video aftermovie event perusahaan full-day.', 1);
    insertPaket.run(2, 'Cetak Kanvas Eksklusif 60x90', 750000, 'paket', 'tambahan', 'Add-on cetak kanvas premium dengan bingkai kayu solid siap pajang.', 1);
    insertPaket.run(3, 'Animasi 2D Explainer & Motion', 1500000, 'menit', 'utama', 'Animasi 2D custom vector dengan voice over profesional per menit durasi.', 1);
    insertPaket.run(4, 'Video Safety Induction HSSE 4K', 3500000, 'menit', 'utama', 'Produksi video K3/HSSE standar industri migas & konstruksi per menit.', 1);
    insertPaket.run(5, 'Modul Interaktif E-Learning LMS', 1200000, 'modul', 'utama', 'Pengembangan modul pembelajaran digital HTML5/SCORM lengkap dengan kuis.', 1);

    // 5. client
    const insertClient = db.prepare('INSERT INTO client (nama_perusahaan, alamat, sumber) VALUES (?, ?, ?)');
    insertClient.run('PT Pertamina Hulu Energi', 'Jl. TB Simatupang Kav. 99, Jakarta Selatan', 'referensi');
    insertClient.run('PT Wijaya Karya (Persero)', 'Jl. D.I. Panjaitan Kav. 9, Jakarta Timur', 'website');
    insertClient.run('Keluarga Bapak Hendra', 'Jl. Raya Ciracas No. 45, Jakarta Timur', 'instagram');
    insertClient.run('PT Indofood Sukses Makmur', 'Sudirman Plaza, Jakarta Selatan', 'referensi');
    insertClient.run('CV Nusantara Logistik', 'Jl. Raya Bogor KM 24, Jakarta Timur', 'website');

    // 6. contact
    const insertContact = db.prepare('INSERT INTO contact (client_id, nama, jabatan, nomor_hp, email) VALUES (?, ?, ?, ?, ?)');
    insertContact.run(1, 'Budi Santoso', 'Manager HSSE', '081211112222', 'budi.hsse@pertamina-contoh.co.id');
    insertContact.run(1, 'Siti Aminah', 'Staf Procurement', '081233334444', 'siti.proc@pertamina-contoh.co.id');
    insertContact.run(2, 'Rizky Pratama', 'Supervisor K3', '081355556666', 'rizky.k3@wika-contoh.co.id');
    insertContact.run(3, 'Hendra Wijaya', 'Klien Perorangan', '081577778888', 'hendra.w@gmail.com');
    insertContact.run(4, 'Dewi Lestari', 'HR Training Specialist', '081799990000', 'dewi.hr@indofood-contoh.co.id');

    // 7. users (empty password_hash until claimed via bootstrap/setup)
    const insertUser = db.prepare(
      'INSERT INTO users (username, nama, email, password_hash, role, unit_id, contact_id) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    insertUser.run('fauzan_owner', 'Fauzan Pratama', 'owner@fnnstudio.id', '', 'owner', null, null);
    insertUser.run('nadia_staff', 'Nadia Kusuma', 'nadia.studio@fnnstudio.id', '', 'staff', 1, null);
    insertUser.run('dimas_kru', 'Dimas Aditya', 'dimas.kru@fnnstudio.id', '', 'kru', 1, null);
    insertUser.run('raka_free', 'Raka Saputra', 'raka.animator@gmail.com', '', 'freelancer', 2, null);
    insertUser.run('tari_free', 'Tari Rahmawati', 'tari.video@gmail.com', '', 'freelancer', 2, null);
    insertUser.run('budi_klien', 'Budi Santoso', 'budi.hsse@pertamina-contoh.co.id', '', 'klien', null, 1);

    // 8. staf & 9. kru
    db.prepare('INSERT INTO staf (user_id, jabatan) VALUES (?, ?)').run(2, 'Admin & Koordinator Studio Ciracas');
    const insertKru = db.prepare('INSERT INTO kru (user_id, tipe_kontrak, keahlian) VALUES (?, ?, ?)');
    insertKru.run(3, 'internal', 'Fotografer Utama & Lighting');
    insertKru.run(4, 'freelance', 'Animator 2D & Motion Graphic');
    insertKru.run(5, 'freelance', 'Videografer & Video Editor');

    // 10. project
    const insertProject = db.prepare(
      'INSERT INTO project (client_id, dibuat_oleh, status, sumber, lokasi, tanggal_mulai, tanggal_selesai, deadline) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    insertProject.run(1, 1, 'selesai', 'staff', 'Kilang Balikpapan / Studio', '2026-09-01', '2026-09-20', '2026-09-25');
    insertProject.run(2, 2, 'produksi', 'website', 'Proyek Tol Cikampek', '2026-11-10', null, '2026-12-05');
    insertProject.run(3, 2, 'terkirim', 'staff', 'Gedung Sasana Kriya TMII', '2026-11-01', '2026-11-02', '2026-11-15');
    insertProject.run(4, 1, 'revisi', 'staff', 'Remote / Studio Ciracas', '2026-10-15', null, '2026-11-25');
    insertProject.run(5, 2, 'menunggu_konfirmasi', 'website', 'Gudang Ciracas', null, null, '2026-12-15');

    // 11. project_item
    const insertItem = db.prepare(
      'INSERT INTO project_item (project_id, package_id, tipe_item, kuantitas, harga_satuan_snapshot) VALUES (?, ?, ?, ?, ?)'
    );
    insertItem.run(1, 5, 'utama', 3, 3500000);
    insertItem.run(2, 5, 'utama', 2, 3500000);
    insertItem.run(3, 1, 'utama', 1, 5000000);
    insertItem.run(3, 3, 'tambahan', 2, 750000);
    insertItem.run(4, 6, 'utama', 5, 1200000);
    insertItem.run(5, 4, 'utama', 2, 1500000);

    // 12. project_contact
    const insertPContact = db.prepare('INSERT INTO project_contact (project_id, contact_id, peran) VALUES (?, ?, ?)');
    insertPContact.run(1, 1, 'pengambil_keputusan');
    insertPContact.run(1, 2, 'pic');
    insertPContact.run(2, 3, 'pic');
    insertPContact.run(3, 4, 'pengambil_keputusan');
    insertPContact.run(4, 5, 'pic');

    // 13. po
    const insertPO = db.prepare('INSERT INTO po (project_id, nomor_po, tanggal_po, link_dokumen) VALUES (?, ?, ?, ?)');
    insertPO.run(1, 'PO/PHE/2026/089', '2026-08-25', 'https://drive.google.com/file/d/po-phe-089');
    insertPO.run(2, 'PO/WIKA/2026/112', '2026-11-05', 'https://drive.google.com/file/d/po-wika-112');
    insertPO.run(3, 'INV-WED-2026-004', '2026-10-20', 'https://drive.google.com/file/d/po-hendra-004');
    insertPO.run(4, 'PO/INDF/2026/045', '2026-10-10', 'https://drive.google.com/file/d/po-indf-045');
    insertPO.run(5, 'DRAFT/NL/2026/001', '2026-11-18', 'https://drive.google.com/file/d/po-nl-001');

    // 14. project_crew
    const insertPCrew = db.prepare('INSERT INTO project_crew (project_id, user_id, peran) VALUES (?, ?, ?)');
    insertPCrew.run(1, 5, 'Videografer & Editor HSSE');
    insertPCrew.run(2, 5, 'Videografer Lapangan');
    insertPCrew.run(3, 3, 'Fotografer Utama');
    insertPCrew.run(4, 4, 'Animator & LMS Developer');
    insertPCrew.run(1, 4, 'Motion Graphic Designer');

    // 15. project_tahapan
    const insertTahapan = db.prepare(
      'INSERT INTO project_tahapan (project_id, nama_tahap, urutan, deadline_tahap, selesai) VALUES (?, ?, ?, ?, ?)'
    );
    insertTahapan.run(1, 'Penyusunan Script & Storyboard', 1, '2026-09-05', 1);
    insertTahapan.run(1, 'Syuting Lapangan & Voice Over', 2, '2026-09-12', 1);
    insertTahapan.run(2, 'Penyusunan Script & Storyboard', 1, '2026-11-14', 1);
    insertTahapan.run(2, 'Syuting Lapangan & Voice Over', 2, '2026-11-22', 0);
    insertTahapan.run(3, 'Editing & Color Grading', 3, '2026-11-12', 1);

    // 16. deliverable
    const insertDeliverable = db.prepare(
      'INSERT INTO deliverable (project_id, versi, judul, link, tipe, tahap, tampil_ke_klien) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    insertDeliverable.run(1, 1, 'Draft Kasar Video HSSE Kilang', 'https://drive.google.com/file/d/p1-v1', 'video', 'Editing', 0);
    insertDeliverable.run(1, 2, 'Final Master Video HSSE Kilang', 'https://drive.google.com/file/d/p1-v2', 'file_final', 'Selesai', 1);
    insertDeliverable.run(3, 1, 'Galeri Foto Wedding Hendra (Edited)', 'https://drive.google.com/file/d/p3-v1', 'foto', 'Editing', 1);
    insertDeliverable.run(4, 1, 'Modul LMS Batch 1-5 Preview', 'https://drive.google.com/file/d/p4-v1', 'render', 'Produksi', 1);
    insertDeliverable.run(4, 2, 'Modul LMS Revisi Audio & Teks', 'https://drive.google.com/file/d/p4-v2', 'render', 'Revisi', 0);

    // 17. revisi & 18. revisi_item
    const insertRevisi = db.prepare('INSERT INTO revisi (project_id, jenis, tanggal, sumber_feedback) VALUES (?, ?, ?, ?)');
    insertRevisi.run(1, 'minor', '2026-09-16', 'Email Budi Santoso');
    insertRevisi.run(3, 'minor', '2026-11-13', 'WhatsApp Hendra Wijaya');
    insertRevisi.run(4, 'minor', '2026-11-05', 'Meeting Zoom Dewi Lestari');
    insertRevisi.run(4, 'minor', '2026-11-12', 'Email Dewi Lestari');
    insertRevisi.run(2, 'minor', '2026-11-16', 'WhatsApp Rizky Pratama');

    const insertRevisiItem = db.prepare('INSERT INTO revisi_item (revisi_id, deskripsi, status) VALUES (?, ?, ?)');
    insertRevisiItem.run(1, 'Perbesar ukuran font teks peringatan APD di menit 01:20', 'selesai');
    insertRevisiItem.run(2, 'Cerahkan tone warna pada 5 foto sesi pelaminan', 'selesai');
    insertRevisiItem.run(3, 'Ganti musik latar modul 2 agar tidak terlalu cepat', 'selesai');
    insertRevisiItem.run(4, 'Perbaiki typo pada kuis evaluasi akhir modul 4', 'terbuka');
    insertRevisiItem.run(5, 'Tambahkan logo K3 nasional di pojok kanan atas storyboard', 'selesai');

    // 19. kendala
    const insertKendala = db.prepare('INSERT INTO kendala (project_id, kategori, deskripsi, tanggal, status) VALUES (?, ?, ?, ?, ?)');
    insertKendala.run(1, 'teknis', 'File video mentah 4K korup sebagian saat transfer dari kartu memori', '2026-09-10', 'selesai');
    insertKendala.run(2, 'non_teknis', 'Izin masuk area proyek tol tertunda 2 hari karena hujan deras', '2026-11-11', 'selesai');
    insertKendala.run(3, 'teknis', 'Lampu flash utama sempat overheat saat sesi foto keluarga', '2026-11-01', 'selesai');
    insertKendala.run(4, 'non_teknis', 'Materi PDF dari divisi HR klien terlambat dikirimkan', '2026-10-20', 'selesai');
    insertKendala.run(2, 'teknis', 'Render preview video lag saat diunggah ke cloud klien', '2026-11-17', 'terbuka');

    // 20. payment
    const insertPayment = db.prepare(
      'INSERT INTO payment (project_id, dicatat_oleh, jumlah, metode, tanggal_bayar, bukti, catatan) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    insertPayment.run(1, 1, 10500000, 'transfer', '2026-09-24', 'https://drive.google.com/file/d/bkt-p1', 'Pelunasan penuh via Mandiri');
    insertPayment.run(3, 2, 6500000, 'transfer', '2026-11-14', 'https://drive.google.com/file/d/bkt-p3', 'Pelunasan paket wedding + 2 kanvas');
    insertPayment.run(2, 1, 3500000, 'transfer', '2026-11-15', 'https://drive.google.com/file/d/bkt-p2', 'Pembayaran sebagian (50%)');
    insertPayment.run(4, 1, 3000000, 'qris', '2026-11-01', 'https://drive.google.com/file/d/bkt-p4', 'Pembayaran tahap awal via QRIS');
    insertPayment.run(4, 1, 3000000, 'transfer', '2026-11-18', 'https://drive.google.com/file/d/bkt-p4-2', 'Pelunasan sisa tagihan LMS');

    // 21. project_log (seed realistic workflow audit logs for Mission Objective 4.8)
    const insertLog = db.prepare(
      'INSERT INTO project_log (project_id, status_lama, status_baru, diubah_oleh, diubah_at) VALUES (?, ?, ?, ?, ?)'
    );
    insertLog.run(1, null, 'menunggu_konfirmasi', 1, '2026-08-22 09:00:00');
    insertLog.run(1, 'menunggu_konfirmasi', 'po_terbit', 1, '2026-08-25 14:15:00');
    insertLog.run(1, 'po_terbit', 'produksi', 2, '2026-09-01 08:30:00');
    insertLog.run(1, 'produksi', 'selesai', 1, '2026-09-20 17:00:00');

    insertLog.run(2, null, 'menunggu_konfirmasi', null, '2026-11-01 10:12:00');
    insertLog.run(2, 'menunggu_konfirmasi', 'po_terbit', 2, '2026-11-05 11:00:00');
    insertLog.run(2, 'po_terbit', 'produksi', 2, '2026-11-10 09:00:00');

    insertLog.run(3, null, 'menunggu_konfirmasi', 2, '2026-10-18 13:20:00');
    insertLog.run(3, 'menunggu_konfirmasi', 'produksi', 2, '2026-11-01 07:00:00');
    insertLog.run(3, 'produksi', 'terkirim', 2, '2026-11-12 19:45:00');

    insertLog.run(4, null, 'menunggu_konfirmasi', 1, '2026-10-08 09:40:00');
    insertLog.run(4, 'menunggu_konfirmasi', 'produksi', 1, '2026-10-15 10:00:00');
    insertLog.run(4, 'produksi', 'revisi', 1, '2026-11-12 16:30:00');

    insertLog.run(5, null, 'menunggu_konfirmasi', null, '2026-11-18 15:10:00');
  });

  tx();
}

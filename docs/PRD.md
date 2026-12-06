# PRD: Sistem To-Do Workflow Software Engineering

**Penulis:** Narend **Versi:** 1.0 (Draft) **Tanggal:** 7 Desember 2026 **Status:** Draft untuk review

## 1. Ringkasan

Aplikasi web pribadi untuk mengelola pengerjaan project software dengan pipeline tetap yang terdiri dari 6 fase: **Planning → Frontend (Prototype, Code) → Backend → Integration → Testing → Deploy**. Setiap fase punya checklist to-do yang terisi otomatis dari template, sehingga setiap project dikerjakan dengan urutan dan standar yang sama.

## 2. Latar Belakang dan Masalah

Saat mengerjakan project (tugas kuliah maupun project pribadi), alur kerja sering tidak konsisten: ada langkah yang terlewat (misalnya testing atau deploy), progres sulit dilihat, dan harus menyusun ulang daftar tugas tiap kali memulai project baru. Workflow AI coding yang optimal (Planning → Frontend → Backend → Integration → Testing) sudah jelas, tetapi belum ada alat yang menerjemahkannya menjadi checklist yang bisa dilacak.

## 3. Tujuan dan Non-Tujuan

### Tujuan

- Menyediakan pipeline 6 fase yang konsisten untuk setiap project.
- Membuat checklist default per fase agar tidak perlu menyusun dari nol.
- Menampilkan progres per fase dan per project secara jelas.
- Memastikan tidak ada fase yang terlewat, terutama Testing dan Deploy.

### Non-Tujuan (di luar MVP)

- Kolaborasi tim multi-user dan manajemen peran.
- Integrasi langsung dengan GitHub, Vercel, atau coding agent.
- Aplikasi mobile native.
- Penagihan, time tracking, atau laporan keuangan.

## 4. Target Pengguna

**Primary:** Narend, mahasiswa computing yang mengerjakan banyak project sekaligus (tugas kuliah, project pribadi, bisnis) dan memakai coding agent dalam workflow-nya.

**Secondary (nanti):** Developer solo atau mahasiswa lain yang ingin workflow terstruktur.

## 5. User Stories

1. Sebagai developer, saya ingin membuat project baru dan langsung mendapat checklist 6 fase, supaya tidak menyusun ulang tiap kali.
2. Sebagai developer, saya ingin mencentang to-do dan melihat progres fase, supaya tahu posisi pekerjaan saya.
3. Sebagai developer, saya ingin menambah, mengedit, menghapus, dan mengurutkan to-do per project, supaya checklist sesuai kebutuhan project.
4. Sebagai developer, saya ingin fase berikutnya terkunci sampai fase sebelumnya selesai (opsional), supaya saya disiplin mengikuti urutan.
5. Sebagai developer, saya ingin menyimpan catatan per fase (link, keputusan, bug), supaya konteks tidak hilang.
6. Sebagai developer, saya ingin dashboard semua project, supaya tahu project mana yang sedang di fase apa.
7. Sebagai developer, saya ingin mengedit template default, supaya workflow saya bisa berkembang.

## 6. Alur Pipeline dan Template Default

| Fase | To-do default |
| --- | --- |
| **1. Planning** | Tentukan tujuan dan scope; list fitur (must/nice); susun user flow; pilih tech stack; draft data model |
| **2a. Frontend: Prototype** | Buat wireframe atau HTML+CSS; layout halaman utama; review desain |
| **2b. Frontend: Code** | Setup template (Next.js/TanStack); buat halaman; buat komponen; cek responsif |
| **3. Backend** | Database schema; API layer (CRUD); Auth (login/register/session) |
| **4. Integration** | Hubungkan API ke frontend; state loading dan error; konfigurasi env |
| **5. Testing** | Verifikasi tiap fitur dari list Planning; test edge case; perbaiki bug |
| **6. Deploy** | Env variable production; deploy ke hosting; domain dan SSL; smoke test; cek log |

Catatan: Frontend memakai satu status; Prototype dan Code hanya pengelompokan to-do di dalamnya.

Template per jenis aplikasi: urutan 6 fase selalu sama untuk semua project, sehingga alur tetap rapi dan teratur. Yang berbeda hanya isi to-do tiap fase sesuai jenis aplikasi (misalnya web app, mobile app, game, atau otomasi). Contoh: fase Backend web app berisi database, API, dan auth, sedangkan jenis lain bisa berisi to-do yang berbeda.

## 7. Kebutuhan Fungsional

### P0: Wajib untuk MVP

| ID | Kebutuhan |
| --- | --- |
| F1 | Buat, edit, dan hapus project (nama, deskripsi, jenis aplikasi, tech stack, deadline) |
| F2 | Saat project dibuat, 6 fase dan to-do default terisi otomatis dari template sesuai jenis aplikasi |
| F3 | Pipeline view: urutan fase dengan status (Belum, Berjalan, Selesai) dan progress bar |
| F4 | Checklist per fase: centang, tambah, edit, hapus, ubah urutan |
| F5 | Status fase otomatis mengikuti to-do (semua selesai = Selesai) |
| F6 | Dashboard daftar project dengan fase aktif dan persentase progres |
| F7 | Autentikasi (login/register) dan data terpisah per user |

### P1: Penting, setelah inti selesai

| ID | Kebutuhan |
| --- | --- |
| F8 | Catatan per fase |
| F9 | Mode kunci fase aktif secara default: fase berikutnya terbuka setelah fase sebelumnya selesai (bisa dimatikan per project) |
| F10 | Prioritas to-do (tinggi/sedang/rendah) |
| F11 | Editor template per jenis aplikasi dan per fase |

### P2: Pengembangan lanjutan

| ID | Kebutuhan |
| --- | --- |
| F12 | Kolom prompt coding agent per fase |
| F13 | Deadline per fase dan reminder |
| F14 | Riwayat aktivitas |
| F15 | Duplikat project atau simpan project sebagai template |

## 8. Kebutuhan Non-Fungsional

- **Performa:** halaman dashboard dan pipeline termuat di bawah 2 detik pada koneksi normal.
- **Responsif:** nyaman dipakai di laptop dan HP.
- **Keamanan:** data hanya bisa diakses pemiliknya (row-level security di database).
- **Keandalan:** perubahan tersimpan otomatis; tidak ada data hilang saat refresh.
- **Kemudahan pakai:** membuat project dan mencentang to-do tidak lebih dari 2 klik dari dashboard.

## 9. Data Model

- **users:** dikelola oleh auth.
- **projects:** id, user\_id, nama, deskripsi, jenis\_app, tech\_stack, deadline, phase\_lock (boolean), created\_at
- **phases:** id, project\_id, nama, urutan, status, catatan
- **tasks:** id, phase\_id, judul, done, prioritas, urutan, catatan
- **templates:** id, user\_id, jenis\_app, nama\_fase, daftar\_task\_default

Relasi: user memiliki banyak project; project memiliki banyak fase; fase memiliki banyak task.

## 10. Alur dan Layar

1. **Login/Register**
2. **Dashboard:** kartu project, progress bar, tombol Project Baru
3. **Form Project Baru:** nama, deskripsi, jenis aplikasi, tech stack, deadline
4. **Halaman Pipeline Project:** 6 fase berurutan, klik fase untuk membuka checklist
5. **Panel Checklist Fase:** daftar to-do, tambah/edit/hapus/urutkan, catatan
6. **Pengaturan Template:** edit to-do default per fase (P1)

## 11. Tech Stack

| Lapisan | Pilihan |
| --- | --- |
| Frontend | Next.js + Tailwind CSS |
| Backend dan database | Supabase (PostgreSQL, Auth, RLS) |
| Hosting | Vercel |

Alasan: selaras dengan workflow di gambar, cepat dibangun dengan coding agent, dan biaya awal nol.

## 12. Metrik Keberhasilan

- Semua project baru memakai pipeline ini dari fase Planning sampai Deploy.
- Minimal 80% project yang dibuat mencapai fase Deploy (bukan berhenti di tengah).
- Waktu membuat project baru dengan checklist lengkap kurang dari 1 menit.
- Tidak ada fase Testing atau Deploy yang terlewat pada project yang ditandai selesai.

## 13. Rencana Rilis

| Milestone | Isi |
| --- | --- |
| M1 | Setup project, skema database, auth |
| M2 | Template fase dan to-do default |
| M3 | Dashboard dan buat project |
| M4 | Halaman pipeline dan checklist (F1-F6 selesai) |
| M5 | Catatan, kunci fase, prioritas, polish |
| M6 | Testing dan deploy ke Vercel (MVP rilis) |

## 14. Risiko dan Asumsi

| Risiko / Asumsi | Mitigasi |
| --- | --- |
| Scope melebar ke fitur P1/P2 sebelum MVP selesai | Kunci scope MVP pada F1-F7 |
| Template default terlalu kaku untuk project tertentu | To-do bisa diedit per project, editor template di P1 |
| Aplikasi jarang dipakai karena terasa menambah kerja | Buat pembuatan project dan centang to-do sangat cepat |
| Asumsi: dipakai satu orang dulu | Multi-user baru dipertimbangkan setelah MVP |

## 15. Keputusan Produk

1. Mode kunci fase aktif secara default dan bisa dimatikan per project.
2. Frontend memakai satu status; Prototype dan Code hanya pengelompokan to-do.
3. Login wajib sejak MVP.
4. Template to-do berbeda per jenis aplikasi, tetapi urutan 6 fase tetap sama.

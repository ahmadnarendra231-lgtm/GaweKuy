# To-Do Workflow

Aplikasi web pribadi untuk mengelola project software dengan pipeline tetap 6 fase:
**Planning → Frontend → Backend → Integration → Testing → Deploy**.

Setiap project baru otomatis terisi checklist default sesuai jenis aplikasi.

Aplikasi ada di subfolder `todo-workflow-app/`; jalankan semua perintah npm dari folder itu.

## Jalan dalam 3 perintah

```bash
cd todo-workflow-app
npm install
npm run dev
# buka http://localhost:3000  ->  /register  ->  buat akun  ->  buat project
```

Data lokal tersimpan di `.data/dev.db` (SQLite). Tidak perlu akun cloud, tidak perlu Docker.

## Yang sudah ada

- Register / login (scrypt + cookie sesi httpOnly bertanda tangan), data terpisah per user
- Dashboard semua project: fase aktif, progress bar, jumlah to-do selesai
- Buat project (nama, deskripsi, jenis aplikasi, tech stack, deadline) → 6 fase + to-do default terisi otomatis
- Template default per jenis aplikasi: Web App, Mobile App, Game, Otomasi
- Halaman pipeline per project: status fase (Belum / Berjalan / Selesai) + progress per fase
- Checklist: centang, tambah, edit (judul/prioritas/catatan), hapus, ubah urutan
- Status fase otomatis mengikuti to-do (semua selesai = Selesai)
- Catatan per fase
- Kunci fase berurutan, bisa dimatikan per project (default aktif)
- Editor template per jenis aplikasi di `/templates`: tambah/edit/hapus/urutkan to-do default, reset ke default
- Prompt coding agent per fase: tulis sendiri atau "Isi contoh otomatis", plus tombol copy
- Deadline per fase + pengingat (badge "Telat N hari" / "N hari lagi" di dashboard dan fase)
- Riwayat aktivitas per project (30 terakhir)
- Duplikat project (6 fase + to-do disalin tanpa progres) dan "Simpan sebagai template" per jenis aplikasi
- Hapus project

## Perintah

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | server development di port 3000 |
| `npm run build` | build produksi |
| `npm start` | jalankan hasil build |
| `npm run lint` | eslint |

## Struktur

```
app/
  actions.ts            server actions (auth, project, task, catatan, lock)
  login/page.tsx        /login
  register/page.tsx     /register
  dashboard/page.tsx    daftar project + form project baru
  projects/[id]/page.tsx  pipeline 6 fase satu project
components/PhasePanel.tsx  kartu fase + checklist
lib/
  db.ts                 koneksi SQLite + skema
  auth.ts               hash password, cookie sesi, requireUser
  data.ts              query & mutasi project/fase/task (cek kepemilikan)
  templates.ts          template default per jenis aplikasi
  types.ts              tipe domain
supabase/migrations/0001_init.sql  skema Postgres + RLS untuk deploy
docs/                   PRD, brief, isi template
```

## Deploy (Supabase + Vercel)

1. Buat project Supabase, jalankan `supabase/migrations/0001_init.sql`.
2. Isi `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SESSION_SECRET`.
3. Deploy ke Vercel.

Status: migrasi + RLS sudah ada, tetapi **driver Supabase belum di-wire** — saat ini aplikasi berjalan di mode lokal (SQLite). Lihat `docs/TECH-PLAN.md` untuk rencana selanjutnya.
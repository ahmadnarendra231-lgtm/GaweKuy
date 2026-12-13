# To-Do Workflow

Aplikasi web pribadi untuk mengerjakan project software dengan pipeline tetap 6 fase:
**Planning → Frontend → Backend → Integration → Testing → Deploy**.
Setiap project baru otomatis terisi checklist default sesuai jenis aplikasi.

## Jalan dalam 3 perintah

```bash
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
  db.ts                 koneksi SQLite lazy-loaded + skema
  supabase.ts           deteksi env + server client @supabase/ssr
  auth.ts               dual-driver auth (SQLite scrypt / Supabase Auth), requireUser
  data.ts               dispatcher async ke driver aktif (SQLite / Supabase)
  drivers/sqlite.ts     implementasi SQLite
  drivers/supabase.ts   implementasi Supabase Postgres (RLS)
  templates.ts          template default per jenis aplikasi
  types.ts              tipe domain
proxy.ts                refresh sesi Supabase di Next.js 16
supabase/migrations/0001_init.sql  skema Postgres + RLS untuk deploy
docs/                   PRD, brief, isi template
```

## Deploy (Supabase + Vercel)

1. Buat project Supabase, jalankan `supabase/migrations/0001_init.sql`.
2. Isi `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY` di environment Vercel (`SUPABASE_SERVICE_ROLE_KEY` tidak dipakai di runtime).
3. Deploy ke Vercel.

Status: **driver Supabase + Supabase Auth sudah terpasang** (dual-driver). Tanpa env Supabase, aplikasi berjalan di mode lokal (SQLite); saat env Supabase diisi, aplikasi otomatis memakai Supabase Auth + Postgres.

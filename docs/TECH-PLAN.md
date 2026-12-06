# Tech Plan — To-Do Workflow MVP

## Keputusan

| Topik | Keputusan | Alasan |
| --- | --- | --- |
| Framework | Next.js 16 (App Router) + TypeScript strict + Tailwind v4 | sesuai PRD §11, satu bahasa untuk frontend & server |
| Mutasi data | Server actions (`app/actions.ts`) | tanpa API layer terpisah, tetap server-side & type-safe |
| Mode lokal | SQLite via `better-sqlite3` di `.data/dev.db` | tidak butuh Docker/cloud, bisa dipakai & dites hari ini |
| Auth lokal | scrypt (node:crypto) + cookie `dfw_session` bertanda tangan HMAC, httpOnly | tanpa dependency auth eksternal |
| Auth produksi | Supabase Auth (rencana) | sesuai PRD §11 |
| Produksi | Supabase Postgres + RLS (`supabase/migrations/0001_init.sql`), hosting Vercel | sesuai PRD §11, RLS menjamin data per-user |
| Template | data di `lib/templates.ts`, fase selalu 6 dan urutannya sama | PRD §6, memudahkan editor template (P1) |
| Kepemilikan data | dicek di `lib/data.ts` (join phase→project→user) sebelum setiap mutasi | pertahanan selain RLS |

## Status milestone

- M1 fondasi (scaffold, skema, auth): **selesai**, build + lint hijau, alur register → login → dashboard terbukti.
- M2 template default: **selesai** (4 jenis aplikasi).
- M3 dashboard + buat project: **selesai**.
- M4 pipeline + checklist F1–F6: **selesai**.
- M5 catatan fase, kunci fase, prioritas: **selesai**. Editor template (F11): **selesai** (`/templates`, tabel `templates`).
- QA P0: **lulus** — tidak ada bug produk pada skenario F1–F7 (auth, 6 fase, kunci fase, checklist, progres, catatan, hapus project, tampilan 375px).
- M6 deploy: migrasi + RLS ada; **driver Supabase belum di-wire**, belum deploy.

## Berikutnya (urutan)

1. Driver Supabase: implementasi `lib/data.ts` versi Postgres/Supabase + Supabase Auth, dipilih otomatis lewat env.
2. Editor template per jenis aplikasi (F11) + simpan template di tabel `templates`.
3. Deadline per fase + reminder (F13), riwayat aktivitas (F14), duplikat project (F15).
4. Deploy ke Vercel + smoke test.

## Standar kode

- TypeScript strict, tanpa `any` di kode domain.
- Semua mutasi lewat server action, tidak ada logika DB di komponen client.
- Setiap query/mutasi mengambil `userId` dari sesi, bukan dari input form.
- `npm run build` dan `npm run lint` wajib hijau sebelum serah terima.

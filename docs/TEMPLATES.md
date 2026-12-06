# Default Template Content (draft for MVP)

Source: PRD section 6. The **phase order is identical for every app type**; only the to-dos inside each phase differ.
Web App rows are copied verbatim from the PRD. Other app types are drafted by JARVIS so the template seeding has
something real to work with - the CEO can edit them (F11 is P1, so they are seeded as data, not hard-coded).

Phases: 1 Planning, 2 Frontend, 3 Backend, 4 Integration, 5 Testing, 6 Deploy.
Frontend uses ONE status; "Prototype" and "Code" are task groups inside it.

## jenis_app = web_app  (from PRD, authoritative)
1. Planning: Tentukan tujuan dan scope; List fitur (must/nice); Susun user flow; Pilih tech stack; Draft data model
2. Frontend - Prototype: Buat wireframe atau HTML+CSS; Layout halaman utama; Review desain
   Frontend - Code: Setup template (Next.js/TanStack); Buat halaman; Buat komponen; Cek responsif
3. Backend: Database schema; API layer (CRUD); Auth (login/register/session)
4. Integration: Hubungkan API ke frontend; State loading dan error; Konfigurasi env
5. Testing: Verifikasi tiap fitur dari list Planning; Test edge case; Perbaiki bug
6. Deploy: Env variable production; Deploy ke hosting; Domain dan SSL; Smoke test; Cek log

## jenis_app = mobile_app  (draft)
1. Planning: Tentukan tujuan dan scope; List fitur (must/nice); Susun user flow; Pilih tech stack (Expo/Flutter); Draft data model
2. Frontend - Prototype: Sketsa layar utama; Alur navigasi antar layar; Review desain
   Frontend - Code: Setup project (Expo/Flutter); Buat layar; Buat komponen; Cek di beberapa ukuran layar
3. Backend: Database schema; API layer (CRUD); Auth; Push notification setup
4. Integration: Hubungkan API ke app; State loading dan error; Konfigurasi env
5. Testing: Verifikasi tiap fitur; Test edge case; Perbaiki bug; Uji di perangkat fisik
6. Deploy: Env variable production; Build release; Submit ke store; Smoke test; Cek crash log

## jenis_app = game  (draft)
1. Planning: Tentukan tujuan dan scope; List fitur (must/nice); Core loop; Pilih engine; Draft data model
2. Frontend - Prototype: Greybox level; Placeholder asset; Review feel
   Frontend - Code: Setup engine project; Implementasi kontrol; Implementasi UI/HUD; Cek performa
3. Backend: Skema save/state; Leaderboard API; Auth (opsional sesuai desain)
4. Integration: Hubungkan save/state ke game; Handling offline/online; Konfigurasi build
5. Testing: Playtest core loop; Test edge case; Perbaiki bug; Cek performa di device lemah
6. Deploy: Build production; Deploy ke hosting/store; Smoke test; Cek log

## jenis_app = automation  (draft)
1. Planning: Tentukan tujuan dan scope; Daftar input dan output; Pilih tool (n8n/script/cron); Draft data model
2. Frontend - Prototype: Sketsa konfigurasi/monitoring; Review kebutuhan
   Frontend - Code: Buat halaman konfigurasi; Buat halaman log/monitoring; Cek responsif
3. Backend: Skema data; Worker/job scheduler; Auth untuk dashboard
4. Integration: Hubungkan integrasi pihak ketiga; Retry dan error handling; Konfigurasi env
5. Testing: Test tiap skenario otomasi; Test edge case dan kegagalan; Perbaiki bug
6. Deploy: Env variable production; Deploy scheduler/worker; Smoke test; Cek log dan alert

## Seeding rule
`templates` rows are (user_id, jenis_app, nama_fase, daftar_task_default). On first login in local mode, and in the
Supabase seed, insert the four app types above for a default/global user (user_id nullable = global default).
Applying a template to a new project copies its tasks into `tasks` with urutan = index order, done = false,
prioritas = 'sedang' unless specified.

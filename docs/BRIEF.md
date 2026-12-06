# Build Brief — To-Do Workflow (6-phase pipeline app)

Source of truth: `docs/PRD.md` (Indonesian). Read it fully before starting.
Default template to-do content: `docs/TEMPLATES.md` (web_app rows are verbatim from the PRD; other app types are
drafts). Use it for seeding instead of inventing your own list.

## Goal
Ship the MVP described in the PRD: a personal web app where every new project is created with a fixed
6-phase pipeline (Planning -> Frontend Prototype -> Frontend Code -> Backend -> Integration -> Testing -> Deploy),
each phase pre-filled with default to-dos from a template, with progress tracking, per-project to-do CRUD,
per-phase notes, optional phase locking, and the P0 features F1-F7.

## Non-negotiable scope for MVP
P0 (F1-F7) first. P1 (F8 notes, F9 lock, F10 priority, F11 template editor) only after F1-F7 pass QA.
P2 is out of scope.

## Repository
`C:\Users\NARENDRA\OpenBot\Shared\Projects\todo-workflow` (shared, all agents can read/write).
Git repo is initialised inside it; do not push anywhere.

## Environment constraints (checked on this machine)
- Node v24.14.0, npm 11.21.1, git available.
- **No Docker.** Supabase CLI cannot start a local stack.
- **No Supabase account / project / keys available yet.** `list_api_keys` is empty.

## Therefore the architecture must satisfy both
1. **Runs locally with zero cloud setup**: `npm install` then `npm run dev` and the whole app works
   (register, login, create project, phases, tasks) - so CEO and QA can actually use and test it today.
2. **Deploy-ready per PRD §11** (Next.js + Tailwind + Supabase on Vercel): ship
   `supabase/migrations/*.sql` with tables + RLS policies matching PRD §9, and a Supabase data driver that is
   selected when `NEXT_PUBLIC_SUPABASE_URL` / `SUPABASE_*` env vars are present.

Recommended shape (tech lead may improve it, but keep both modes working):
- Next.js App Router + TypeScript + Tailwind, server actions for mutations.
- `lib/db` exposes one typed repository interface (`getProjects`, `createProject`, `listPhases`, `toggleTask`, ...).
- Two drivers behind it: `local` (Node built-in `node:sqlite`, file at `.data/dev.db`, scrypt password hashing +
  signed cookie session) and `supabase` (supabase-js + Supabase Auth). No extra native deps if avoidable.
- One `supabase/migrations/0001_init.sql` + `seed.sql` containing the PRD §6 default templates per app type.

## Rules
- No secrets in the repo. `.env.example` only.
- Everything typed, no `any` dumps, `npm run build` and `npm run lint` must pass before handoff.
- Write enough docs in `README.md` so the CEO can run it in 3 commands.
- Report back with the exact file list and the commands you ran with their result.

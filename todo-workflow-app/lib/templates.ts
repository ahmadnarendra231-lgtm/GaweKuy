import type { AppType } from "./types"

/**
 * Default 6-phase pipeline. The phase order is identical for every app type
 * (PRD section 6); only the tasks inside each phase differ.
 * "Prototype" and "Code" are task groups inside phase 2 (Frontend), not phases.
 */
export const PHASE_NAMES = [
  "Planning",
  "Frontend",
  "Backend",
  "Integration",
  "Testing",
  "Deploy",
] as const

export type PhaseName = (typeof PHASE_NAMES)[number]

export interface TemplateTask {
  title: string
  group?: string
}

export type Template = Record<PhaseName, TemplateTask[]>

export const TEMPLATES: Record<AppType, Template> = {
  web_app: {
    Planning: [
      { title: "Tentukan tujuan dan scope" },
      { title: "List fitur (must/nice)" },
      { title: "Susun user flow" },
      { title: "Pilih tech stack" },
      { title: "Draft data model" },
    ],
    Frontend: [
      { title: "Buat wireframe atau HTML+CSS", group: "Prototype" },
      { title: "Layout halaman utama", group: "Prototype" },
      { title: "Review desain", group: "Prototype" },
      { title: "Setup template (Next.js/TanStack)", group: "Code" },
      { title: "Buat halaman", group: "Code" },
      { title: "Buat komponen", group: "Code" },
      { title: "Cek responsif", group: "Code" },
    ],
    Backend: [
      { title: "Database schema" },
      { title: "API layer (CRUD)" },
      { title: "Auth (login/register/session)" },
    ],
    Integration: [
      { title: "Hubungkan API ke frontend" },
      { title: "State loading dan error" },
      { title: "Konfigurasi env" },
    ],
    Testing: [
      { title: "Verifikasi tiap fitur dari list Planning" },
      { title: "Test edge case" },
      { title: "Perbaiki bug" },
    ],
    Deploy: [
      { title: "Env variable production" },
      { title: "Deploy ke hosting" },
      { title: "Domain dan SSL" },
      { title: "Smoke test" },
      { title: "Cek log" },
    ],
  },
  mobile_app: {
    Planning: [
      { title: "Tentukan tujuan dan scope" },
      { title: "List fitur (must/nice)" },
      { title: "Susun user flow" },
      { title: "Pilih tech stack (Expo/Flutter)" },
      { title: "Draft data model" },
    ],
    Frontend: [
      { title: "Sketsa layar utama", group: "Prototype" },
      { title: "Alur navigasi antar layar", group: "Prototype" },
      { title: "Review desain", group: "Prototype" },
      { title: "Setup project (Expo/Flutter)", group: "Code" },
      { title: "Buat layar", group: "Code" },
      { title: "Buat komponen", group: "Code" },
      { title: "Cek di beberapa ukuran layar", group: "Code" },
    ],
    Backend: [
      { title: "Database schema" },
      { title: "API layer (CRUD)" },
      { title: "Auth (login/register/session)" },
      { title: "Push notification setup" },
    ],
    Integration: [
      { title: "Hubungkan API ke app" },
      { title: "State loading dan error" },
      { title: "Konfigurasi env" },
    ],
    Testing: [
      { title: "Verifikasi tiap fitur" },
      { title: "Test edge case" },
      { title: "Perbaiki bug" },
      { title: "Uji di perangkat fisik" },
    ],
    Deploy: [
      { title: "Env variable production" },
      { title: "Build release" },
      { title: "Submit ke store" },
      { title: "Smoke test" },
      { title: "Cek crash log" },
    ],
  },
  game: {
    Planning: [
      { title: "Tentukan tujuan dan scope" },
      { title: "List fitur (must/nice)" },
      { title: "Core loop" },
      { title: "Pilih engine" },
      { title: "Draft data model" },
    ],
    Frontend: [
      { title: "Greybox level", group: "Prototype" },
      { title: "Placeholder asset", group: "Prototype" },
      { title: "Review feel", group: "Prototype" },
      { title: "Setup engine project", group: "Code" },
      { title: "Implementasi kontrol", group: "Code" },
      { title: "Implementasi UI/HUD", group: "Code" },
      { title: "Cek performa", group: "Code" },
    ],
    Backend: [
      { title: "Skema save/state" },
      { title: "Leaderboard API" },
      { title: "Auth (opsional sesuai desain)" },
    ],
    Integration: [
      { title: "Hubungkan save/state ke game" },
      { title: "Handling offline/online" },
      { title: "Konfigurasi build" },
    ],
    Testing: [
      { title: "Playtest core loop" },
      { title: "Test edge case" },
      { title: "Perbaiki bug" },
      { title: "Cek performa di device lemah" },
    ],
    Deploy: [
      { title: "Build production" },
      { title: "Deploy ke hosting/store" },
      { title: "Smoke test" },
      { title: "Cek log" },
    ],
  },
  automation: {
    Planning: [
      { title: "Tentukan tujuan dan scope" },
      { title: "Daftar input dan output" },
      { title: "Pilih tool (n8n/script/cron)" },
      { title: "Draft data model" },
    ],
    Frontend: [
      { title: "Sketsa konfigurasi/monitoring", group: "Prototype" },
      { title: "Review kebutuhan", group: "Prototype" },
      { title: "Buat halaman konfigurasi", group: "Code" },
      { title: "Buat halaman log/monitoring", group: "Code" },
      { title: "Cek responsif", group: "Code" },
    ],
    Backend: [
      { title: "Skema data" },
      { title: "Worker/job scheduler" },
      { title: "Auth untuk dashboard" },
    ],
    Integration: [
      { title: "Hubungkan integrasi pihak ketiga" },
      { title: "Retry dan error handling" },
      { title: "Konfigurasi env" },
    ],
    Testing: [
      { title: "Test tiap skenario otomasi" },
      { title: "Test edge case dan kegagalan" },
      { title: "Perbaiki bug" },
    ],
    Deploy: [
      { title: "Env variable production" },
      { title: "Deploy scheduler/worker" },
      { title: "Smoke test" },
      { title: "Cek log dan alert" },
    ],
  },
}

export function templateFor(appType: AppType): Template {
  return TEMPLATES[appType] ?? TEMPLATES.web_app
}

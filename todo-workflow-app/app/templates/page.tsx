import Link from "next/link"
import {
  addTemplateTaskAction,
  deleteTemplateTaskAction,
  logoutAction,
  moveTemplateTaskAction,
  resetTemplateAction,
  updateTemplateTaskAction,
} from "../actions"
import { requireUser } from "@/lib/auth"
import { getTemplateForAppType } from "@/lib/data"
import { PHASE_NAMES } from "@/lib/templates"
import { APP_TYPES, type AppType } from "@/lib/types"

export const metadata = { title: "Template | To-Do Workflow" }
export const dynamic = "force-dynamic"

function resolveAppType(raw: string | undefined): AppType {
  return APP_TYPES.some((t) => t.value === raw) ? (raw as AppType) : "web_app"
}

export default async function TemplatesPage({
  searchParams,
}: {
  searchParams: Promise<{ appType?: string }>
}) {
  const user = await requireUser()
  const { appType: rawAppType } = await searchParams
  const appType = resolveAppType(rawAppType)
  const template = await getTemplateForAppType(user.id, appType)
  const activeLabel = APP_TYPES.find((t) => t.value === appType)?.label ?? "Web App"

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-4">
          <div className="min-w-0">
            <Link href="/dashboard" className="text-xs font-medium text-indigo-600 hover:underline">
              ← Dashboard
            </Link>
            <h1 className="truncate text-lg font-semibold text-slate-900">Editor Template</h1>
          </div>
          <div className="flex shrink-0 items-center gap-3 text-sm">
            <span className="hidden text-slate-500 sm:inline">{user.name}</span>
            <form action={logoutAction}>
              <button className="rounded-lg border border-slate-300 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100">
                Keluar
              </button>
            </form>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-4 py-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {APP_TYPES.map((type) => {
              const active = type.value === appType
              return (
                <Link
                  key={type.value}
                  href={`/templates?appType=${type.value}`}
                  className={`rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                    active
                      ? "bg-indigo-600 text-white shadow-sm"
                      : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {type.label}
                </Link>
              )
            })}
          </div>

          <form action={resetTemplateAction}>
            <input type="hidden" name="appType" value={appType} />
            <button
              type="submit"
              className="rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-sm font-medium text-amber-800 hover:bg-amber-100"
            >
              Kembalikan ke default
            </button>
          </form>
        </div>

        <p className="mb-6 text-sm text-slate-500">
          Mengedit template <span className="font-medium text-slate-700">{activeLabel}</span>. Perubahan berlaku hanya
          untuk project yang dibuat setelah ini; project lama tidak berubah.
        </p>

        <div className="space-y-4">
          {PHASE_NAMES.map((phaseName, phaseIndex) => {
            const tasks = template[phaseName]
            return (
              <section key={phaseName} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-slate-900">
                    {phaseIndex + 1}. {phaseName}
                  </h2>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                    {tasks.length} to-do
                  </span>
                </div>

                {tasks.length === 0 ? (
                  <p className="mb-3 rounded-xl border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-400">
                    Belum ada to-do default di fase ini.
                  </p>
                ) : (
                  <ul className="mb-3 space-y-2">
                    {tasks.map((task, index) => (
                      <li key={`${phaseName}-${index}-${task.title}`} className="rounded-xl border border-slate-200 p-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm text-slate-800">{task.title}</p>
                            {task.group ? (
                              <span className="mt-1 inline-block rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700">
                                {task.group}
                              </span>
                            ) : null}
                          </div>

                          <div className="flex shrink-0 items-center gap-1">
                            <form action={moveTemplateTaskAction}>
                              <input type="hidden" name="appType" value={appType} />
                              <input type="hidden" name="phaseName" value={phaseName} />
                              <input type="hidden" name="index" value={index} />
                              <input type="hidden" name="direction" value="up" />
                              <button
                                type="submit"
                                disabled={index === 0}
                                aria-label="Naikkan"
                                className="rounded px-1.5 py-1 text-xs text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-30"
                              >
                                ↑
                              </button>
                            </form>
                            <form action={moveTemplateTaskAction}>
                              <input type="hidden" name="appType" value={appType} />
                              <input type="hidden" name="phaseName" value={phaseName} />
                              <input type="hidden" name="index" value={index} />
                              <input type="hidden" name="direction" value="down" />
                              <button
                                type="submit"
                                disabled={index === tasks.length - 1}
                                aria-label="Turunkan"
                                className="rounded px-1.5 py-1 text-xs text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-30"
                              >
                                ↓
                              </button>
                            </form>
                          </div>
                        </div>

                        <details className="mt-2">
                          <summary className="cursor-pointer text-[11px] font-medium text-slate-400 hover:text-indigo-600">
                            Edit
                          </summary>
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <form action={updateTemplateTaskAction} className="flex min-w-0 flex-1 items-center gap-2">
                              <input type="hidden" name="appType" value={appType} />
                              <input type="hidden" name="phaseName" value={phaseName} />
                              <input type="hidden" name="index" value={index} />
                              <input
                                name="title"
                                defaultValue={task.title}
                                required
                                className="min-w-0 flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm outline-none focus:border-indigo-500"
                              />
                              <button
                                type="submit"
                                className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700"
                              >
                                Simpan
                              </button>
                            </form>
                            <form action={deleteTemplateTaskAction}>
                              <input type="hidden" name="appType" value={appType} />
                              <input type="hidden" name="phaseName" value={phaseName} />
                              <input type="hidden" name="index" value={index} />
                              <button
                                type="submit"
                                className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                              >
                                Hapus
                              </button>
                            </form>
                          </div>
                        </details>
                      </li>
                    ))}
                  </ul>
                )}

                <form action={addTemplateTaskAction} className="flex gap-2">
                  <input type="hidden" name="appType" value={appType} />
                  <input type="hidden" name="phaseName" value={phaseName} />
                  <input
                    name="title"
                    required
                    placeholder={`Tambah to-do default ${phaseName}...`}
                    className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                  <button
                    type="submit"
                    className="shrink-0 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
                  >
                    Tambah
                  </button>
                </form>
              </section>
            )
          })}
        </div>
      </div>
    </main>
  )
}

import Link from "next/link"
import { createProjectAction, duplicateProjectAction, logoutAction } from "../actions"
import { requireUser } from "@/lib/auth"
import { listProjectSummaries } from "@/lib/data"
import { deadlineInfo, formatDate } from "@/lib/dates"
import { APP_TYPES } from "@/lib/types"

export const metadata = { title: "Dashboard | To-Do Workflow" }
export const dynamic = "force-dynamic"

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const user = await requireUser()
  const projects = await listProjectSummaries(user.id)
  const { error } = await searchParams

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">To-Do Workflow</p>
            <h1 className="text-lg font-semibold text-slate-900">Dashboard</h1>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <Link
              href="/templates"
              className="rounded-lg border border-slate-300 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100"
            >
              Template
            </Link>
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
        {error ? (
          <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
        ) : null}

        <details className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm" open={projects.length === 0}>
          <summary className="cursor-pointer list-none text-sm font-semibold text-slate-900">
            + Project Baru
          </summary>
          <form action={createProjectAction} className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm font-medium text-slate-700 sm:col-span-2">
              Nama project
              <input
                name="name"
                required
                placeholder="Contoh: Aplikasi Kas Kos"
                className="rounded-lg border border-slate-300 px-3 py-2 font-normal outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium text-slate-700 sm:col-span-2">
              Deskripsi
              <textarea
                name="description"
                rows={2}
                placeholder="Satu kalimat tentang project ini"
                className="rounded-lg border border-slate-300 px-3 py-2 font-normal outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
              Jenis aplikasi
              <select
                name="appType"
                className="rounded-lg border border-slate-300 px-3 py-2 font-normal outline-none focus:border-indigo-500"
              >
                {APP_TYPES.map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
              Tech stack
              <input
                name="techStack"
                placeholder="Next.js, Supabase"
                className="rounded-lg border border-slate-300 px-3 py-2 font-normal outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
              Deadline
              <input
                name="deadline"
                type="date"
                className="rounded-lg border border-slate-300 px-3 py-2 font-normal outline-none focus:border-indigo-500"
              />
            </label>
            <label className="flex items-center gap-2 self-end pb-2 text-sm text-slate-700">
              <input type="checkbox" name="phaseLock" defaultChecked className="h-4 w-4 rounded border-slate-300" />
              Kunci fase berurutan
            </label>
            <div className="sm:col-span-2">
              <button className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500">
                Buat project + checklist 6 fase
              </button>
            </div>
          </form>
        </details>

        {projects.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <p className="text-slate-900 font-medium">Belum ada project</p>
            <p className="mt-1 text-sm text-slate-500">
              Buat project pertama, checklist 6 fase langsung terisi otomatis.
            </p>
          </div>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {projects.map((project) => {
              const deadline = formatDate(project.deadline)
              const projectReminder = deadlineInfo(project.deadline)
              const phaseReminder = deadlineInfo(project.activePhaseDeadline)
              return (
                <li key={project.id} className="flex flex-col gap-2">
                  <Link
                    href={`/projects/${project.id}`}
                    className="block h-full rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-300 hover:shadow"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2 className="font-semibold text-slate-900">{project.name}</h2>
                        <p className="mt-0.5 text-sm text-slate-500">
                          Fase aktif: <span className="font-medium text-slate-700">{project.activePhase}</span>
                        </p>
                      </div>
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                        {project.progress}%
                      </span>
                    </div>

                    <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-indigo-500"
                        style={{ width: `${project.progress}%` }}
                      />
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                      <span>
                        {project.doneTasks}/{project.totalTasks} to-do
                      </span>
                      {project.techStack ? <span>· {project.techStack}</span> : null}
                      {deadline ? <span>· Deadline {deadline}</span> : null}
                    </div>

                    {phaseReminder || projectReminder ? (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {phaseReminder && phaseReminder.state !== "later" ? (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                              phaseReminder.state === "overdue"
                                ? "bg-red-100 text-red-700"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {project.activePhase}: {phaseReminder.label}
                          </span>
                        ) : null}
                        {projectReminder && projectReminder.state !== "later" ? (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                              projectReminder.state === "overdue"
                                ? "bg-red-100 text-red-700"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            Project: {projectReminder.label}
                          </span>
                        ) : null}
                      </div>
                    ) : null}
                  </Link>
                  <form action={duplicateProjectAction} className="self-start">
                    <input type="hidden" name="projectId" value={project.id} />
                    <button className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100">
                      Duplikat
                    </button>
                  </form>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </main>
  )
}

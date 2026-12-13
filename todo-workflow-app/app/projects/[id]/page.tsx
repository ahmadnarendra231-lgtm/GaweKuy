import Link from "next/link"
import { notFound } from "next/navigation"
import { PhasePanel } from "@/components/PhasePanel"
import {
  deleteProjectAction,
  duplicateProjectAction,
  saveAsTemplateAction,
  setPhaseLockAction,
  updateProjectAction,
} from "@/app/actions"
import { requireUser } from "@/lib/auth"
import { getProjectDetail, listActivities } from "@/lib/data"
import { deadlineInfo, formatDate } from "@/lib/dates"
import { APP_TYPES } from "@/lib/types"

export const dynamic = "force-dynamic"

function formatDateTime(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  })
}

export default async function ProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ notice?: string }>
}) {
  const user = await requireUser()
  const { id } = await params
  const { notice } = await searchParams
  const detail = await getProjectDetail(user.id, id)
  if (!detail) notFound()

  const { project, phases, progress, doneTasks, totalTasks } = detail
  const deadline = formatDate(project.deadline)
  const deadlineWarning = deadlineInfo(project.deadline)
  const appTypeLabel = APP_TYPES.find((t) => t.value === project.appType)?.label ?? project.appType
  const activities = await listActivities(user.id, project.id, 30)

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-4xl px-4 py-4">
          <Link href="/dashboard" className="text-xs font-medium text-slate-500 hover:text-indigo-600">
            ← Dashboard
          </Link>
          <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-xl font-semibold text-slate-900">{project.name}</h1>
              <p className="mt-1 text-sm text-slate-500">
                {appTypeLabel}
                {project.techStack ? ` · ${project.techStack}` : ""}
                {deadline ? ` · Deadline ${deadline}` : ""}
              </p>
              {deadlineWarning && deadlineWarning.state !== "later" ? (
                <p
                  className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${
                    deadlineWarning.state === "overdue"
                      ? "bg-red-100 text-red-700"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {deadlineWarning.label}
                </p>
              ) : null}
            </div>
            <div className="text-right">
              <p className="text-2xl font-semibold text-slate-900">{progress}%</p>
              <p className="text-xs text-slate-500">
                {doneTasks}/{totalTasks} to-do selesai
              </p>
            </div>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-indigo-500" style={{ width: `${progress}%` }} />
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-4xl px-4 py-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3">
          <form action={setPhaseLockAction} className="flex items-center gap-2 text-sm text-slate-700">
            <input type="hidden" name="projectId" value={project.id} />
            <input
              type="checkbox"
              name="phaseLock"
              defaultChecked={project.phaseLock}
              className="h-4 w-4 rounded border-slate-300"
            />
            <span>Kunci fase (fase berikutnya terbuka setelah fase sebelumnya selesai)</span>
            <button className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-100">
              Terapkan
            </button>
          </form>

          <details className="relative">
            <summary className="cursor-pointer text-xs font-medium text-slate-500 hover:text-indigo-600">
              Pengaturan project
            </summary>
            <div className="mt-3 w-72 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
              <form action={updateProjectAction} className="flex flex-col gap-2">
                <input type="hidden" name="projectId" value={project.id} />
                <input
                  name="name"
                  defaultValue={project.name}
                  className="rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
                />
                <textarea
                  name="description"
                  defaultValue={project.description}
                  rows={2}
                  className="rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
                />
                <input
                  name="techStack"
                  defaultValue={project.techStack}
                  placeholder="Tech stack"
                  className="rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
                />
                <input
                  name="deadline"
                  type="date"
                  defaultValue={project.deadline ?? ""}
                  className="rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
                />
                <button className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white">
                  Simpan
                </button>
              </form>
              <form action={deleteProjectAction} className="mt-3 border-t border-slate-100 pt-3">
                <input type="hidden" name="projectId" value={project.id} />
                <button className="text-xs font-medium text-red-600 hover:underline">
                  Hapus project ini
                </button>
              </form>
            </div>
          </details>
        </div>

        {notice === "template" ? (
          <p className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
            Project ini tersimpan sebagai template {appTypeLabel}. Project baru akan memakai daftar to-do ini.
          </p>
        ) : null}
        {notice === "gagal" ? (
          <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            Template gagal disimpan. Coba lagi.
          </p>
        ) : null}

        <div className="mb-5 flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3">
          <form action={duplicateProjectAction}>
            <input type="hidden" name="projectId" value={project.id} />
            <button className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100">
              Duplikat project
            </button>
          </form>
          <form action={saveAsTemplateAction}>
            <input type="hidden" name="projectId" value={project.id} />
            <button className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100">
              Simpan sebagai template {appTypeLabel}
            </button>
          </form>
          <span className="text-[11px] text-slate-500">
            Duplikat menyalin 6 fase dan to-do tanpa progres. Simpan sebagai template mengubah default untuk
            project baru berjenis {appTypeLabel}.
          </span>
        </div>

        <div className="space-y-4">
          {phases.map((phase) => (
            <PhasePanel key={phase.id} projectId={project.id} phase={phase} />
          ))}
        </div>

        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">Riwayat aktivitas</h2>
            <span className="text-[11px] text-slate-500">{activities.length} terakhir</span>
          </div>
          {activities.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">Belum ada aktivitas.</p>
          ) : (
            <ol className="mt-3 space-y-2">
              {activities.map((activity) => (
                <li key={activity.id} className="flex items-start gap-3 text-sm">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-400" />
                  <span className="min-w-0 flex-1 text-slate-700">{activity.message}</span>
                  <span className="shrink-0 text-[11px] text-slate-400">{formatDateTime(activity.createdAt)}</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </main>
  )
}

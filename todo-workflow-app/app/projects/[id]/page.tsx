import Link from "next/link"
import { notFound } from "next/navigation"
import { PhasePanel } from "@/components/PhasePanel"
import {
  deleteProjectAction,
  setPhaseLockAction,
  updateProjectAction,
} from "@/app/actions"
import { requireUser } from "@/lib/auth"
import { getProjectDetail } from "@/lib/data"
import { APP_TYPES } from "@/lib/types"

export const dynamic = "force-dynamic"

function formatDate(value: string | null): string | null {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })
}

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser()
  const { id } = await params
  const detail = getProjectDetail(user.id, id)
  if (!detail) notFound()

  const { project, phases, progress, doneTasks, totalTasks } = detail
  const deadline = formatDate(project.deadline)
  const appTypeLabel = APP_TYPES.find((t) => t.value === project.appType)?.label ?? project.appType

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

        <div className="space-y-4">
          {phases.map((phase) => (
            <PhasePanel key={phase.id} projectId={project.id} phase={phase} />
          ))}
        </div>
      </div>
    </main>
  )
}

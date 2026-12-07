import {
  addTaskAction,
  deleteTaskAction,
  generatePhasePromptAction,
  moveTaskAction,
  savePhaseNotesAction,
  savePhasePromptAction,
  setPhaseDeadlineAction,
  toggleTaskAction,
  updateTaskAction,
} from "@/app/actions"
import { CopyPromptButton } from "@/components/CopyPromptButton"
import { deadlineInfo, formatDate } from "@/lib/dates"
import type { PhaseDetail, Task } from "@/lib/types"

const STATUS_STYLE: Record<PhaseDetail["status"], string> = {
  pending: "bg-slate-100 text-slate-600",
  "in-progress": "bg-amber-100 text-amber-700",
  completed: "bg-emerald-100 text-emerald-700",
}

const STATUS_LABEL: Record<PhaseDetail["status"], string> = {
  pending: "Belum",
  "in-progress": "Berjalan",
  completed: "Selesai",
}

const PRIORITY_STYLE: Record<Task["priority"], string> = {
  high: "bg-red-100 text-red-700",
  medium: "bg-sky-100 text-sky-700",
  low: "bg-slate-100 text-slate-600",
}

const PRIORITY_LABEL: Record<Task["priority"], string> = {
  high: "Tinggi",
  medium: "Sedang",
  low: "Rendah",
}

function DeadlineBadge({ deadline }: { deadline: string }) {
  const info = deadlineInfo(deadline)
  if (!info) return null
  const tone =
    info.state === "overdue"
      ? "bg-red-100 text-red-700"
      : info.state === "today" || info.state === "soon"
        ? "bg-amber-100 text-amber-800"
        : "bg-slate-100 text-slate-600"
  return (
    <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${tone}`}>
      {info.label} · {formatDate(deadline)}
    </span>
  )
}

function TaskItem({ projectId, task, locked }: { projectId: string; task: Task; locked: boolean }) {
  return (
    <li className="rounded-xl border border-slate-200 bg-white p-3">
      <div className="flex items-start gap-3">
        <form action={toggleTaskAction} className="pt-0.5">
          <input type="hidden" name="projectId" value={projectId} />
          <input type="hidden" name="taskId" value={task.id} />
          <button
            type="submit"
            disabled={locked}
            aria-label={task.done ? "Tandai belum selesai" : "Tandai selesai"}
            className={`flex h-5 w-5 items-center justify-center rounded border text-xs font-bold transition ${
              task.done
                ? "border-emerald-500 bg-emerald-500 text-white"
                : "border-slate-300 text-transparent hover:border-indigo-400"
            } ${locked ? "cursor-not-allowed opacity-50" : ""}`}
          >
            ✓
          </button>
        </form>

        <div className="min-w-0 flex-1">
          <p className={`text-sm ${task.done ? "text-slate-400 line-through" : "text-slate-800"}`}>{task.title}</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${PRIORITY_STYLE[task.priority]}`}>
              {PRIORITY_LABEL[task.priority]}
            </span>
            {task.group ? (
              <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700">
                {task.group}
              </span>
            ) : null}
            {task.notes ? <span className="text-[11px] text-slate-500">{task.notes}</span> : null}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <form action={moveTaskAction}>
            <input type="hidden" name="projectId" value={projectId} />
            <input type="hidden" name="taskId" value={task.id} />
            <input type="hidden" name="direction" value="up" />
            <button
              className="rounded px-1.5 py-1 text-xs text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Naikkan"
            >
              ↑
            </button>
          </form>
          <form action={moveTaskAction}>
            <input type="hidden" name="projectId" value={projectId} />
            <input type="hidden" name="taskId" value={task.id} />
            <input type="hidden" name="direction" value="down" />
            <button
              className="rounded px-1.5 py-1 text-xs text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Turunkan"
            >
              ↓
            </button>
          </form>
        </div>
      </div>

      <details className="mt-2">
        <summary className="cursor-pointer text-[11px] font-medium text-slate-400 hover:text-indigo-600">Edit</summary>
        <form action={updateTaskAction} className="mt-2 flex flex-col gap-2">
          <input type="hidden" name="projectId" value={projectId} />
          <input type="hidden" name="taskId" value={task.id} />
          <input
            name="title"
            defaultValue={task.title}
            className="rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
          />
          <select name="priority" defaultValue={task.priority} className="rounded-lg border border-slate-300 px-2 py-1.5 text-sm">
            <option value="high">Tinggi</option>
            <option value="medium">Sedang</option>
            <option value="low">Rendah</option>
          </select>
          <textarea
            name="notes"
            defaultValue={task.notes}
            rows={2}
            placeholder="Catatan to-do"
            className="rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
          />
          <div className="flex gap-2">
            <button className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white">Simpan</button>
          </div>
        </form>
        <form action={deleteTaskAction} className="mt-2">
          <input type="hidden" name="projectId" value={projectId} />
          <input type="hidden" name="taskId" value={task.id} />
          <button className="text-[11px] font-medium text-red-600 hover:underline">Hapus to-do</button>
        </form>
      </details>
    </li>
  )
}

export function PhasePanel({ projectId, phase }: { projectId: string; phase: PhaseDetail }) {
  const groups = phase.tasks.reduce<Record<string, Task[]>>((acc, task) => {
    const key = task.group ?? ""
    acc[key] = acc[key] ?? []
    acc[key].push(task)
    return acc
  }, {})

  return (
    <section className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-[11px] font-bold text-white">
            {phase.order + 1}
          </span>
          <h2 className="font-semibold text-slate-900">{phase.name}</h2>
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${STATUS_STYLE[phase.status]}`}>
            {STATUS_LABEL[phase.status]}
          </span>
          {phase.locked ? (
            <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-600">Terkunci</span>
          ) : null}
          {phase.deadline ? <DeadlineBadge deadline={phase.deadline} /> : null}
        </div>
        <span className="text-xs font-medium text-slate-500">
          {phase.tasks.filter((t) => t.done).length}/{phase.tasks.length} · {phase.progress}%
        </span>
      </header>

      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
        <div className="h-full rounded-full bg-indigo-500" style={{ width: `${phase.progress}%` }} />
      </div>

      <div className="mt-3 space-y-4">
        {Object.entries(groups).map(([group, tasks]) => (
          <div key={group || "default"}>
            {group ? (
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">{group}</p>
            ) : null}
            <ul className="space-y-2">
              {tasks.map((task) => (
                <TaskItem key={task.id} projectId={projectId} task={task} locked={phase.locked} />
              ))}
            </ul>
          </div>
        ))}
        {phase.tasks.length === 0 ? (
          <p className="text-sm text-slate-500">Belum ada to-do di fase ini.</p>
        ) : null}
      </div>

      {!phase.locked ? (
        <form action={addTaskAction} className="mt-3 flex flex-wrap gap-2">
          <input type="hidden" name="projectId" value={projectId} />
          <input type="hidden" name="phaseId" value={phase.id} />
          <input
            name="title"
            required
            placeholder="Tambah to-do..."
            className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
          />
          <select name="priority" className="rounded-lg border border-slate-300 px-2 py-1.5 text-sm">
            <option value="medium">Sedang</option>
            <option value="high">Tinggi</option>
            <option value="low">Rendah</option>
          </select>
          <button className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-indigo-500">
            Tambah
          </button>
        </form>
      ) : null}

      <details className="mt-3">
        <summary className="cursor-pointer text-xs font-medium text-slate-500 hover:text-indigo-600">
          Catatan fase {phase.notes ? "(ada)" : ""}
        </summary>
        <form action={savePhaseNotesAction} className="mt-2 flex flex-col gap-2">
          <input type="hidden" name="projectId" value={projectId} />
          <input type="hidden" name="phaseId" value={phase.id} />
          <textarea
            name="notes"
            defaultValue={phase.notes}
            rows={3}
            placeholder="Link, keputusan, atau bug untuk fase ini"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button className="self-start rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white">
            Simpan catatan
          </button>
        </form>
      </details>

      <details className="mt-2">
        <summary className="cursor-pointer text-xs font-medium text-slate-500 hover:text-indigo-600">
          Deadline fase {phase.deadline ? `(${formatDate(phase.deadline)})` : ""}
        </summary>
        <form action={setPhaseDeadlineAction} className="mt-2 flex flex-wrap items-center gap-2">
          <input type="hidden" name="projectId" value={projectId} />
          <input type="hidden" name="phaseId" value={phase.id} />
          <input
            name="deadline"
            type="date"
            defaultValue={phase.deadline ?? ""}
            className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
          />
          <button className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white">Simpan</button>
          <span className="text-[11px] text-slate-500">Kosongkan lalu simpan untuk menghapus deadline.</span>
        </form>
      </details>

      <details className="mt-2">
        <summary className="cursor-pointer text-xs font-medium text-slate-500 hover:text-indigo-600">
          Prompt coding agent {phase.prompt ? "(ada)" : ""}
        </summary>
        <div className="mt-2 flex flex-col gap-2">
          <form action={savePhasePromptAction} className="flex flex-col gap-2">
            <input type="hidden" name="projectId" value={projectId} />
            <input type="hidden" name="phaseId" value={phase.id} />
            <textarea
              id={`prompt-${phase.id}`}
              name="prompt"
              defaultValue={phase.prompt}
              rows={6}
              placeholder="Prompt siap tempel untuk coding agent (Claude Code, Codex, ...)"
              className="rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white">
                Simpan prompt
              </button>
              <CopyPromptButton targetId={`prompt-${phase.id}`} fallback={phase.prompt} />
            </div>
          </form>
          <form action={generatePhasePromptAction}>
            <input type="hidden" name="projectId" value={projectId} />
            <input type="hidden" name="phaseId" value={phase.id} />
            <button className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100">
              Isi contoh otomatis
            </button>
          </form>
        </div>
      </details>
    </section>
  )
}

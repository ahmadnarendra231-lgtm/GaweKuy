import crypto from "node:crypto"
import { getDb } from "./db"
import { PHASE_NAMES, TEMPLATES, templateFor, type PhaseName, type Template, type TemplateTask } from "./templates"
import {
  APP_TYPES,
  type Activity,
  type AppType,
  type PhaseDetail,
  type PhaseStatus,
  type Priority,
  type Project,
  type ProjectDetail,
  type ProjectSummary,
  type Task,
} from "./types"

interface ProjectRow {
  id: string
  userId: string
  name: string
  description: string
  appType: AppType
  techStack: string
  deadline: string | null
  phaseLock: number
  createdAt: string
}

interface PhaseRow {
  id: string
  projectId: string
  name: string
  order: number
  status: PhaseStatus
  notes: string
  deadline: string | null
  prompt: string
}

interface TaskRow {
  id: string
  phaseId: string
  title: string
  done: number
  priority: Priority
  order: number
  notes: string
  groupName: string | null
}

const toProject = (r: ProjectRow): Project => ({
  id: r.id,
  name: r.name,
  description: r.description,
  appType: r.appType,
  techStack: r.techStack,
  deadline: r.deadline,
  phaseLock: r.phaseLock !== 0,
  createdAt: r.createdAt,
})

const toPhase = (r: PhaseRow) => ({
  id: r.id,
  projectId: r.projectId,
  name: r.name,
  order: r.order,
  status: r.status,
  notes: r.notes,
  deadline: r.deadline,
  prompt: r.prompt,
})

const toTask = (r: TaskRow): Task => ({
  id: r.id,
  phaseId: r.phaseId,
  title: r.title,
  done: r.done !== 0,
  priority: r.priority,
  order: r.order,
  notes: r.notes,
  group: r.groupName,
})

function phaseStatus(tasks: { done: boolean }[], hasTasks: boolean, current: PhaseStatus): PhaseStatus {
  if (!hasTasks) return "pending"
  const done = tasks.filter((t) => t.done).length
  if (done === tasks.length) return "completed"
  if (done > 0) return "in-progress"
  return current === "completed" ? "pending" : "pending"
}

export function recomputePhase(phaseId: string): void {
  const db = getDb()
  const phase = db.prepare("SELECT id, status FROM phases WHERE id = ?").get(phaseId) as
    | { id: string; status: PhaseStatus }
    | undefined
  if (!phase) return
  const tasks = db.prepare("SELECT done FROM tasks WHERE phaseId = ?").all(phaseId) as { done: number }[]
  const next = phaseStatus(
    tasks.map((t) => ({ done: t.done !== 0 })),
    tasks.length > 0,
    phase.status
  )
  if (next !== phase.status) {
    db.prepare("UPDATE phases SET status = ? WHERE id = ?").run(next, phaseId)
  }
}

function ownerOfProject(projectId: string): string | null {
  const row = getDb().prepare("SELECT userId FROM projects WHERE id = ?").get(projectId) as
    | { userId: string }
    | undefined
  return row?.userId ?? null
}

function ownerOfPhase(phaseId: string): { userId: string; projectId: string } | null {
  const row = getDb()
    .prepare(
      `SELECT p.userId AS userId, ph.projectId AS projectId
       FROM phases ph JOIN projects p ON p.id = ph.projectId
       WHERE ph.id = ?`
    )
    .get(phaseId) as { userId: string; projectId: string } | undefined
  return row ?? null
}

function ownerOfTask(taskId: string): { userId: string; projectId: string; phaseId: string } | null {
  const row = getDb()
    .prepare(
      `SELECT p.userId AS userId, ph.projectId AS projectId, ph.id AS phaseId
       FROM tasks t JOIN phases ph ON ph.id = t.phaseId JOIN projects p ON p.id = ph.projectId
       WHERE t.id = ?`
    )
    .get(taskId) as { userId: string; projectId: string; phaseId: string } | undefined
  return row ?? null
}

/** F14: append one line to the project's activity history. */
export function logActivity(userId: string, projectId: string, message: string): void {
  getDb()
    .prepare(
      `INSERT INTO activities (id, projectId, userId, message, createdAt) VALUES (?, ?, ?, ?, ?)`
    )
    .run(crypto.randomUUID(), projectId, userId, message, new Date().toISOString())
}

export function listActivities(userId: string, projectId: string, limit = 40): Activity[] {
  if (ownerOfProject(projectId) !== userId) return []
  return getDb()
    .prepare(
      `SELECT id, projectId, message, createdAt FROM activities
       WHERE projectId = ? ORDER BY createdAt DESC, rowid DESC LIMIT ?`
    )
    .all(projectId, limit) as Activity[]
}

export interface NewProjectInput {
  name: string
  description: string
  appType: AppType
  techStack: string
  deadline: string | null
  phaseLock: boolean
}

/** F1 + F2: create a project and seed its 6 phases and default to-dos. */
export function createProject(userId: string, input: NewProjectInput): string {
  const db = getDb()
  const projectId = crypto.randomUUID()
  const template = getTemplateForAppType(input.appType)
  const now = new Date().toISOString()

  const insertProject = db.prepare(
    `INSERT INTO projects (id, userId, name, description, appType, techStack, deadline, phaseLock, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
  const insertPhase = db.prepare(
    `INSERT INTO phases (id, projectId, name, "order", status, notes) VALUES (?, ?, ?, ?, 'pending', '')`
  )
  const insertTask = db.prepare(
    `INSERT INTO tasks (id, phaseId, title, done, priority, "order", notes, groupName)
     VALUES (?, ?, ?, 0, 'medium', ?, '', ?)`
  )

  db.transaction(() => {
    insertProject.run(
      projectId,
      userId,
      input.name,
      input.description,
      input.appType,
      input.techStack,
      input.deadline,
      input.phaseLock ? 1 : 0,
      now
    )
    PHASE_NAMES.forEach((name, index) => {
      const phaseId = crypto.randomUUID()
      insertPhase.run(phaseId, projectId, name, index)
      template[name].forEach((task, taskIndex) => {
        insertTask.run(crypto.randomUUID(), phaseId, task.title, taskIndex, task.group ?? null)
      })
    })
  })()

  logActivity(userId, projectId, `Project "${input.name}" dibuat`)
  return projectId
}

export function listProjectSummaries(userId: string): ProjectSummary[] {
  const db = getDb()
  const rows = db
    .prepare("SELECT * FROM projects WHERE userId = ? ORDER BY createdAt DESC")
    .all(userId) as ProjectRow[]

  const phaseStmt = db.prepare('SELECT * FROM phases WHERE projectId = ? ORDER BY "order"')
  const taskStmt = db.prepare("SELECT done FROM tasks WHERE phaseId = ?")

  return rows.map((row) => {
    const phases = phaseStmt.all(row.id) as PhaseRow[]
    let doneTasks = 0
    let totalTasks = 0
    for (const phase of phases) {
      const tasks = taskStmt.all(phase.id) as { done: number }[]
      totalTasks += tasks.length
      doneTasks += tasks.filter((t) => t.done !== 0).length
    }
    const active = phases.find((p) => p.status !== "completed") ?? phases[phases.length - 1]
    return {
      ...toProject(row),
      activePhase: active?.name ?? "-",
      activePhaseDeadline: active?.deadline ?? null,
      progress: totalTasks === 0 ? 0 : Math.round((doneTasks / totalTasks) * 100),
      doneTasks,
      totalTasks,
    }
  })
}

export function getProjectDetail(userId: string, projectId: string): ProjectDetail | null {
  const db = getDb()
  const projectRow = db.prepare("SELECT * FROM projects WHERE id = ? AND userId = ?").get(projectId, userId) as
    | ProjectRow
    | undefined
  if (!projectRow) return null

  const project = toProject(projectRow)
  const phaseRows = db
    .prepare('SELECT * FROM phases WHERE projectId = ? ORDER BY "order"')
    .all(projectId) as PhaseRow[]
  const taskStmt = db.prepare('SELECT * FROM tasks WHERE phaseId = ? ORDER BY "order", rowid')

  let doneTasks = 0
  let totalTasks = 0
  const phases: PhaseDetail[] = phaseRows.map((row, index) => {
    const tasks = (taskStmt.all(row.id) as TaskRow[]).map(toTask)
    totalTasks += tasks.length
    doneTasks += tasks.filter((t) => t.done).length
    const previousCompleted = phaseRows
      .slice(0, index)
      .every((p) => p.status === "completed")
    return {
      ...toPhase(row),
      tasks,
      progress: tasks.length === 0 ? 0 : Math.round((tasks.filter((t) => t.done).length / tasks.length) * 100),
      locked: project.phaseLock && index > 0 && !previousCompleted,
    }
  })

  return {
    project,
    phases,
    progress: totalTasks === 0 ? 0 : Math.round((doneTasks / totalTasks) * 100),
    doneTasks,
    totalTasks,
  }
}

export function toggleTask(userId: string, taskId: string): void {
  const db = getDb()
  const owner = ownerOfTask(taskId)
  if (!owner || owner.userId !== userId) throw new Error("Not found")
  const row = db.prepare("SELECT title, done FROM tasks WHERE id = ?").get(taskId) as {
    title: string
    done: number
  }
  db.prepare("UPDATE tasks SET done = CASE done WHEN 0 THEN 1 ELSE 0 END WHERE id = ?").run(taskId)
  recomputePhase(owner.phaseId)
  logActivity(
    userId,
    owner.projectId,
    `${row.done ? "Membuka centang" : "Mencentang"} to-do "${row.title}"`
  )
}

export function addTask(userId: string, phaseId: string, title: string, priority: Priority = "medium"): void {
  const db = getDb()
  const owner = ownerOfPhase(phaseId)
  if (!owner || owner.userId !== userId) throw new Error("Not found")
  const max = db.prepare('SELECT COALESCE(MAX("order"), -1) AS m FROM tasks WHERE phaseId = ?').get(phaseId) as {
    m: number
  }
  db.prepare(
    `INSERT INTO tasks (id, phaseId, title, done, priority, "order", notes, groupName)
     VALUES (?, ?, ?, 0, ?, ?, '', NULL)`
  ).run(crypto.randomUUID(), phaseId, title, priority, max.m + 1)
  recomputePhase(phaseId)
  logActivity(userId, owner.projectId, `Menambah to-do "${title}"`)
}

export function updateTask(
  userId: string,
  taskId: string,
  patch: { title?: string; priority?: Priority; notes?: string }
): void {
  const db = getDb()
  const owner = ownerOfTask(taskId)
  if (!owner || owner.userId !== userId) throw new Error("Not found")
  const sets: string[] = []
  const values: unknown[] = []
  if (patch.title !== undefined) {
    sets.push("title = ?")
    values.push(patch.title)
  }
  if (patch.priority !== undefined) {
    sets.push("priority = ?")
    values.push(patch.priority)
  }
  if (patch.notes !== undefined) {
    sets.push("notes = ?")
    values.push(patch.notes)
  }
  if (sets.length === 0) return
  values.push(taskId)
  db.prepare(`UPDATE tasks SET ${sets.join(", ")} WHERE id = ?`).run(...values)
  const row = db.prepare("SELECT title FROM tasks WHERE id = ?").get(taskId) as { title: string } | undefined
  logActivity(userId, owner.projectId, `Mengubah to-do "${row?.title ?? ""}"`)
}

export function deleteTask(userId: string, taskId: string): void {
  const db = getDb()
  const owner = ownerOfTask(taskId)
  if (!owner || owner.userId !== userId) throw new Error("Not found")
  const row = db.prepare("SELECT title FROM tasks WHERE id = ?").get(taskId) as { title: string } | undefined
  db.prepare("DELETE FROM tasks WHERE id = ?").run(taskId)
  recomputePhase(owner.phaseId)
  logActivity(userId, owner.projectId, `Menghapus to-do "${row?.title ?? ""}"`)
}

export function moveTask(userId: string, taskId: string, direction: "up" | "down"): void {
  const db = getDb()
  const owner = ownerOfTask(taskId)
  if (!owner || owner.userId !== userId) throw new Error("Not found")
  const current = db.prepare('SELECT id, "order" FROM tasks WHERE id = ?').get(taskId) as {
    id: string
    order: number
  }
  const neighbour = db
    .prepare(
      direction === "up"
        ? 'SELECT id, "order" FROM tasks WHERE phaseId = ? AND "order" < ? ORDER BY "order" DESC LIMIT 1'
        : 'SELECT id, "order" FROM tasks WHERE phaseId = ? AND "order" > ? ORDER BY "order" ASC LIMIT 1'
    )
    .get(owner.phaseId, current.order) as { id: string; order: number } | undefined
  if (!neighbour) return
  db.transaction(() => {
    db.prepare('UPDATE tasks SET "order" = ? WHERE id = ?').run(neighbour.order, current.id)
    db.prepare('UPDATE tasks SET "order" = ? WHERE id = ?').run(current.order, neighbour.id)
  })()
  const row = db.prepare("SELECT title FROM tasks WHERE id = ?").get(taskId) as { title: string } | undefined
  logActivity(userId, owner.projectId, `Mengubah urutan to-do "${row?.title ?? ""}"`)
}

export function setPhaseNotes(userId: string, phaseId: string, notes: string): void {
  const db = getDb()
  const owner = ownerOfPhase(phaseId)
  if (!owner || owner.userId !== userId) throw new Error("Not found")
  db.prepare("UPDATE phases SET notes = ? WHERE id = ?").run(notes, phaseId)
  const row = db.prepare("SELECT name FROM phases WHERE id = ?").get(phaseId) as { name: string } | undefined
  logActivity(userId, owner.projectId, `Menyimpan catatan fase ${row?.name ?? ""}`)
}

/** F13: deadline per phase; the reminder is computed from this date in the UI. */
export function setPhaseDeadline(userId: string, phaseId: string, deadline: string | null): void {
  const db = getDb()
  const owner = ownerOfPhase(phaseId)
  if (!owner || owner.userId !== userId) throw new Error("Not found")
  db.prepare("UPDATE phases SET deadline = ? WHERE id = ?").run(deadline, phaseId)
  const row = db.prepare("SELECT name FROM phases WHERE id = ?").get(phaseId) as { name: string } | undefined
  logActivity(
    userId,
    owner.projectId,
    deadline
      ? `Menetapkan deadline fase ${row?.name ?? ""}: ${deadline}`
      : `Menghapus deadline fase ${row?.name ?? ""}`
  )
}

/** F12: free-text prompt for a coding agent, stored per phase. */
export function setPhasePrompt(userId: string, phaseId: string, prompt: string): void {
  const db = getDb()
  const owner = ownerOfPhase(phaseId)
  if (!owner || owner.userId !== userId) throw new Error("Not found")
  db.prepare("UPDATE phases SET prompt = ? WHERE id = ?").run(prompt, phaseId)
  const row = db.prepare("SELECT name FROM phases WHERE id = ?").get(phaseId) as { name: string } | undefined
  logActivity(userId, owner.projectId, `Menyimpan prompt coding agent fase ${row?.name ?? ""}`)
}

export function setPhaseLock(userId: string, projectId: string, phaseLock: boolean): void {
  const db = getDb()
  if (ownerOfProject(projectId) !== userId) throw new Error("Not found")
  db.prepare("UPDATE projects SET phaseLock = ? WHERE id = ?").run(phaseLock ? 1 : 0, projectId)
  logActivity(
    userId,
    projectId,
    phaseLock ? "Mengaktifkan kunci fase berurutan" : "Mematikan kunci fase berurutan"
  )
}

export function deleteProject(userId: string, projectId: string): void {
  const db = getDb()
  if (ownerOfProject(projectId) !== userId) throw new Error("Not found")
  db.prepare("DELETE FROM projects WHERE id = ? AND userId = ?").run(projectId, userId)
}

export function updateProject(
  userId: string,
  projectId: string,
  patch: Partial<Pick<NewProjectInput, "name" | "description" | "techStack" | "deadline">>
): void {
  const db = getDb()
  if (ownerOfProject(projectId) !== userId) throw new Error("Not found")
  const sets: string[] = []
  const values: unknown[] = []
  if (patch.name !== undefined) {
    sets.push("name = ?")
    values.push(patch.name)
  }
  if (patch.description !== undefined) {
    sets.push("description = ?")
    values.push(patch.description)
  }
  if (patch.techStack !== undefined) {
    sets.push("techStack = ?")
    values.push(patch.techStack)
  }
  if (patch.deadline !== undefined) {
    sets.push("deadline = ?")
    values.push(patch.deadline)
  }
  if (sets.length === 0) return
  values.push(projectId)
  db.prepare(`UPDATE projects SET ${sets.join(", ")} WHERE id = ?`).run(...values)
  logActivity(userId, projectId, "Mengubah pengaturan project")
}

/** F15: copy a project's phases and to-dos as a fresh project with no completed work. */
export function duplicateProject(userId: string, projectId: string): string | null {
  const db = getDb()
  const source = db.prepare("SELECT * FROM projects WHERE id = ? AND userId = ?").get(projectId, userId) as
    | ProjectRow
    | undefined
  if (!source) return null

  const newId = crypto.randomUUID()
  const now = new Date().toISOString()
  const phaseRows = db
    .prepare('SELECT * FROM phases WHERE projectId = ? ORDER BY "order"')
    .all(projectId) as PhaseRow[]
  const taskStmt = db.prepare('SELECT * FROM tasks WHERE phaseId = ? ORDER BY "order", rowid')

  db.transaction(() => {
    db.prepare(
      `INSERT INTO projects (id, userId, name, description, appType, techStack, deadline, phaseLock, createdAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      newId,
      userId,
      `${source.name} (salinan)`,
      source.description,
      source.appType,
      source.techStack,
      source.deadline,
      source.phaseLock,
      now
    )

    const insertPhase = db.prepare(
      `INSERT INTO phases (id, projectId, name, "order", status, notes, deadline, prompt)
       VALUES (?, ?, ?, ?, 'pending', ?, ?, ?)`
    )
    const insertTask = db.prepare(
      `INSERT INTO tasks (id, phaseId, title, done, priority, "order", notes, groupName)
       VALUES (?, ?, ?, 0, ?, ?, ?, ?)`
    )

    for (const phase of phaseRows) {
      const phaseId = crypto.randomUUID()
      insertPhase.run(phaseId, newId, phase.name, phase.order, phase.notes, phase.deadline, phase.prompt)
      const tasks = taskStmt.all(phase.id) as TaskRow[]
      tasks.forEach((task) => {
        insertTask.run(
          crypto.randomUUID(),
          phaseId,
          task.title,
          task.priority,
          task.order,
          task.notes,
          task.groupName
        )
      })
    }
  })()

  logActivity(userId, newId, `Project diduplikasi dari "${source.name}"`)
  return newId
}

/** F15: store a project's current to-do lists as the template for its app type. */
export function saveProjectAsTemplate(userId: string, projectId: string): boolean {
  const db = getDb()
  const project = db.prepare("SELECT * FROM projects WHERE id = ? AND userId = ?").get(projectId, userId) as
    | ProjectRow
    | undefined
  if (!project) return false

  const phaseRows = db
    .prepare('SELECT * FROM phases WHERE projectId = ? ORDER BY "order"')
    .all(projectId) as PhaseRow[]
  const taskStmt = db.prepare('SELECT title, groupName FROM tasks WHERE phaseId = ? ORDER BY "order", rowid')

  for (const phase of phaseRows) {
    if (!(PHASE_NAMES as readonly string[]).includes(phase.name)) continue
    const tasks = (taskStmt.all(phase.id) as { title: string; groupName: string | null }[]).map((t) => {
      const title = t.title.trim()
      return t.groupName ? { title, group: t.groupName } : { title }
    })
    savePhaseTemplateTasks(project.appType, phase.name as PhaseName, tasks.filter((t) => t.title.length > 0))
  }

  logActivity(userId, projectId, `Menyimpan project sebagai template ${project.appType}`)
  return true
}

function parseTemplateTasks(raw: string, fallback: TemplateTask[]): TemplateTask[] {
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return fallback
    return parsed
      .filter((item): item is { title: unknown; group?: unknown } => typeof item === "object" && item !== null)
      .map((item) => {
        const title = typeof item.title === "string" ? item.title.trim() : ""
        const group = typeof item.group === "string" && item.group.trim() ? item.group.trim() : undefined
        return group ? { title, group } : { title }
      })
      .filter((item) => item.title.length > 0)
  } catch {
    return fallback
  }
}

/** Seed default templates into SQLite on first use without overwriting edited rows. */
export function ensureTemplatesSeeded(): void {
  const db = getDb()
  const expectedCount = APP_TYPES.length * PHASE_NAMES.length
  const row = db.prepare("SELECT COUNT(*) AS count FROM templates").get() as { count: number }
  if (row.count >= expectedCount) return

  const now = new Date().toISOString()
  const insert = db.prepare(
    `INSERT OR IGNORE INTO templates (id, appType, phaseName, tasks, updatedAt)
     VALUES (?, ?, ?, ?, ?)`
  )

  db.transaction(() => {
    for (const { value: appType } of APP_TYPES) {
      const defaults = TEMPLATES[appType]
      for (const phaseName of PHASE_NAMES) {
        insert.run(crypto.randomUUID(), appType, phaseName, JSON.stringify(defaults[phaseName]), now)
      }
    }
  })()
}

// Templates are global to the app's single-user scope in local mode, so callers guard by session (requireUser).
export function getTemplateForAppType(appType: AppType): Template {
  ensureTemplatesSeeded()
  const db = getDb()
  const fallback = templateFor(appType)
  const rows = db
    .prepare("SELECT phaseName, tasks FROM templates WHERE appType = ?")
    .all(appType) as { phaseName: string; tasks: string }[]

  const byPhase = new Map(rows.map((r) => [r.phaseName, r.tasks]))
  const result = {} as Template
  for (const phaseName of PHASE_NAMES) {
    const raw = byPhase.get(phaseName)
    result[phaseName] = raw !== undefined ? parseTemplateTasks(raw, fallback[phaseName]) : [...fallback[phaseName]]
  }
  return result
}

function getPhaseTemplateTasks(appType: AppType, phaseName: PhaseName): TemplateTask[] {
  ensureTemplatesSeeded()
  const db = getDb()
  const row = db
    .prepare("SELECT tasks FROM templates WHERE appType = ? AND phaseName = ?")
    .get(appType, phaseName) as { tasks: string } | undefined
  const fallback = templateFor(appType)[phaseName]
  return row ? parseTemplateTasks(row.tasks, fallback) : [...fallback]
}

function savePhaseTemplateTasks(appType: AppType, phaseName: PhaseName, tasks: TemplateTask[]): void {
  const db = getDb()
  const now = new Date().toISOString()
  db.prepare(
    `INSERT INTO templates (id, appType, phaseName, tasks, updatedAt)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(appType, phaseName) DO UPDATE SET
       tasks = excluded.tasks,
       updatedAt = excluded.updatedAt`
  ).run(crypto.randomUUID(), appType, phaseName, JSON.stringify(tasks), now)
}

export function addTemplateTask(appType: AppType, phaseName: PhaseName, title: string): void {
  const clean = title.trim()
  if (!clean) return
  const tasks = getPhaseTemplateTasks(appType, phaseName)
  tasks.push({ title: clean })
  savePhaseTemplateTasks(appType, phaseName, tasks)
}

export function updateTemplateTask(appType: AppType, phaseName: PhaseName, index: number, title: string): void {
  const clean = title.trim()
  if (!clean) return
  const tasks = getPhaseTemplateTasks(appType, phaseName)
  if (index < 0 || index >= tasks.length) return
  const existing = tasks[index]
  tasks[index] = existing.group ? { title: clean, group: existing.group } : { title: clean }
  savePhaseTemplateTasks(appType, phaseName, tasks)
}

export function deleteTemplateTask(appType: AppType, phaseName: PhaseName, index: number): void {
  const tasks = getPhaseTemplateTasks(appType, phaseName)
  if (index < 0 || index >= tasks.length) return
  tasks.splice(index, 1)
  savePhaseTemplateTasks(appType, phaseName, tasks)
}

export function moveTemplateTask(
  appType: AppType,
  phaseName: PhaseName,
  index: number,
  direction: "up" | "down"
): void {
  const tasks = getPhaseTemplateTasks(appType, phaseName)
  const target = direction === "up" ? index - 1 : index + 1
  if (index < 0 || index >= tasks.length || target < 0 || target >= tasks.length) return
  ;[tasks[index], tasks[target]] = [tasks[target], tasks[index]]
  savePhaseTemplateTasks(appType, phaseName, tasks)
}

export function resetTemplateForAppType(appType: AppType): void {
  const db = getDb()
  const defaults = templateFor(appType)
  const now = new Date().toISOString()
  const upsert = db.prepare(
    `INSERT INTO templates (id, appType, phaseName, tasks, updatedAt)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(appType, phaseName) DO UPDATE SET
       tasks = excluded.tasks,
       updatedAt = excluded.updatedAt`
  )
  db.transaction(() => {
    for (const phaseName of PHASE_NAMES) {
      upsert.run(crypto.randomUUID(), appType, phaseName, JSON.stringify(defaults[phaseName]), now)
    }
  })()
}

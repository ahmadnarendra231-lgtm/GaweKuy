import crypto from "node:crypto"
import { getDb } from "./db"
import { PHASE_NAMES, templateFor } from "./templates"
import type {
  AppType,
  PhaseDetail,
  PhaseStatus,
  Priority,
  Project,
  ProjectDetail,
  ProjectSummary,
  Task,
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
  const template = templateFor(input.appType)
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
  db.prepare("UPDATE tasks SET done = CASE done WHEN 0 THEN 1 ELSE 0 END WHERE id = ?").run(taskId)
  recomputePhase(owner.phaseId)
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
}

export function deleteTask(userId: string, taskId: string): void {
  const db = getDb()
  const owner = ownerOfTask(taskId)
  if (!owner || owner.userId !== userId) throw new Error("Not found")
  db.prepare("DELETE FROM tasks WHERE id = ?").run(taskId)
  recomputePhase(owner.phaseId)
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
}

export function setPhaseNotes(userId: string, phaseId: string, notes: string): void {
  const db = getDb()
  const owner = ownerOfPhase(phaseId)
  if (!owner || owner.userId !== userId) throw new Error("Not found")
  db.prepare("UPDATE phases SET notes = ? WHERE id = ?").run(notes, phaseId)
}

export function setPhaseLock(userId: string, projectId: string, phaseLock: boolean): void {
  const db = getDb()
  if (ownerOfProject(projectId) !== userId) throw new Error("Not found")
  db.prepare("UPDATE projects SET phaseLock = ? WHERE id = ?").run(phaseLock ? 1 : 0, projectId)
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
}

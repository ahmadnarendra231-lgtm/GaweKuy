import { createSupabaseServerClient } from "../supabase"
import { PHASE_NAMES, templateFor, type PhaseName, type Template, type TemplateTask } from "../templates"
import type {
  Activity,
  AppType,
  Phase,
  PhaseDetail,
  PhaseStatus,
  Priority,
  Project,
  ProjectDetail,
  ProjectSummary,
  Task,
} from "../types"
import type { NewProjectInput } from "./sqlite"

interface PgProjectRow {
  id: string
  user_id: string
  name: string
  description: string
  app_type: AppType
  tech_stack: string
  deadline: string | null
  phase_lock: boolean
  created_at: string
}

interface PgPhaseRow {
  id: string
  project_id: string
  name: string
  order: number
  status: PhaseStatus
  notes: string
  deadline: string | null
  prompt: string
}

interface PgTaskRow {
  id: string
  phase_id: string
  title: string
  done: boolean
  priority: Priority
  order: number
  notes: string
  group_name: string | null
  created_at: string
}

interface PgActivityRow {
  id: string
  project_id: string
  user_id: string
  message: string
  created_at: string
}

interface PgTemplateRow {
  phase_name: string
  default_tasks: unknown
}

function normalizeDeadline(value: string | null | undefined): string | null {
  const clean = value?.trim()
  return clean ? clean : null
}

const toProject = (r: PgProjectRow): Project => ({
  id: r.id,
  name: r.name,
  description: r.description,
  appType: r.app_type,
  techStack: r.tech_stack,
  deadline: r.deadline,
  phaseLock: r.phase_lock,
  createdAt: r.created_at,
})

const toPhase = (r: PgPhaseRow): Phase => ({
  id: r.id,
  projectId: r.project_id,
  name: r.name,
  order: r.order,
  status: r.status,
  notes: r.notes,
  deadline: r.deadline,
  prompt: r.prompt,
})

const toTask = (r: PgTaskRow): Task => ({
  id: r.id,
  phaseId: r.phase_id,
  title: r.title,
  done: r.done,
  priority: r.priority,
  order: r.order,
  notes: r.notes,
  group: r.group_name,
})

function computePhaseStatus(tasks: { done: boolean }[]): PhaseStatus {
  if (tasks.length === 0) return "pending"
  const done = tasks.filter((t) => t.done).length
  if (done === tasks.length) return "completed"
  if (done > 0) return "in-progress"
  return "pending"
}

function normalizeTemplateTasks(raw: unknown, fallback: TemplateTask[]): TemplateTask[] {
  if (!Array.isArray(raw)) return [...fallback]
  return raw
    .filter((item): item is { title: unknown; group?: unknown } => typeof item === "object" && item !== null)
    .map((item) => {
      const title = typeof item.title === "string" ? item.title.trim() : ""
      const group = typeof item.group === "string" && item.group.trim() ? item.group.trim() : undefined
      return group ? { title, group } : { title }
    })
    .filter((item) => item.title.length > 0)
}

async function ownerOfProject(projectId: string): Promise<string | null> {
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase
    .from("projects")
    .select("user_id")
    .eq("id", projectId)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return (data as { user_id: string } | null)?.user_id ?? null
}

async function ownerOfPhase(phaseId: string): Promise<{ userId: string; projectId: string; name: string } | null> {
  const supabase = await createSupabaseServerClient()
  const { data: phase, error: phaseErr } = await supabase
    .from("phases")
    .select("project_id, name")
    .eq("id", phaseId)
    .maybeSingle()
  if (phaseErr) throw new Error(phaseErr.message)
  if (!phase) return null
  const ph = phase as { project_id: string; name: string }
  const userId = await ownerOfProject(ph.project_id)
  if (!userId) return null
  return { userId, projectId: ph.project_id, name: ph.name }
}

async function ownerOfTask(
  taskId: string
): Promise<{ userId: string; projectId: string; phaseId: string; title: string; done: boolean; order: number } | null> {
  const supabase = await createSupabaseServerClient()
  const { data: task, error: taskErr } = await supabase
    .from("tasks")
    .select("phase_id, title, done, order")
    .eq("id", taskId)
    .maybeSingle()
  if (taskErr) throw new Error(taskErr.message)
  if (!task) return null
  const t = task as { phase_id: string; title: string; done: boolean; order: number }
  const phaseOwner = await ownerOfPhase(t.phase_id)
  if (!phaseOwner) return null
  return {
    userId: phaseOwner.userId,
    projectId: phaseOwner.projectId,
    phaseId: t.phase_id,
    title: t.title,
    done: t.done,
    order: t.order,
  }
}

export async function recomputePhase(phaseId: string): Promise<void> {
  const supabase = await createSupabaseServerClient()
  const { data: phase, error: phaseErr } = await supabase
    .from("phases")
    .select("id, status")
    .eq("id", phaseId)
    .maybeSingle()
  if (phaseErr) throw new Error(phaseErr.message)
  if (!phase) return

  const { data: tasks, error: tasksErr } = await supabase
    .from("tasks")
    .select("done")
    .eq("phase_id", phaseId)
  if (tasksErr) throw new Error(tasksErr.message)

  const next = computePhaseStatus((tasks ?? []) as { done: boolean }[])
  if (next !== (phase as { status: PhaseStatus }).status) {
    const { error: updateErr } = await supabase.from("phases").update({ status: next }).eq("id", phaseId)
    if (updateErr) throw new Error(updateErr.message)
  }
}

export async function logActivity(userId: string, projectId: string, message: string): Promise<void> {
  const supabase = await createSupabaseServerClient()
  const { error } = await supabase.from("activities").insert({
    project_id: projectId,
    user_id: userId,
    message,
  })
  if (error) throw new Error(error.message)
}

export async function listActivities(userId: string, projectId: string, limit = 40): Promise<Activity[]> {
  if ((await ownerOfProject(projectId)) !== userId) return []
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase
    .from("activities")
    .select("id, project_id, user_id, message, created_at")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(limit)
  if (error) throw new Error(error.message)
  return ((data ?? []) as PgActivityRow[]).map((r) => ({
    id: r.id,
    projectId: r.project_id,
    message: r.message,
    createdAt: r.created_at,
  }))
}

export async function createProject(userId: string, input: NewProjectInput): Promise<string> {
  const supabase = await createSupabaseServerClient()
  const template = await getTemplateForAppType(userId, input.appType)

  const { data: createdProject, error: projectErr } = await supabase
    .from("projects")
    .insert({
      user_id: userId,
      name: input.name,
      description: input.description,
      app_type: input.appType,
      tech_stack: input.techStack,
      deadline: normalizeDeadline(input.deadline),
      phase_lock: input.phaseLock,
    })
    .select("id")
    .single()
  if (projectErr || !createdProject) throw new Error(projectErr?.message ?? "Gagal membuat project")

  const projectId = (createdProject as { id: string }).id

  const phaseRows = PHASE_NAMES.map((name, index) => ({
    project_id: projectId,
    name,
    order: index,
    status: "pending" as const,
    notes: "",
    deadline: null,
    prompt: "",
  }))

  const { data: createdPhases, error: phasesErr } = await supabase
    .from("phases")
    .insert(phaseRows)
    .select("id, name")
  if (phasesErr || !createdPhases) throw new Error(phasesErr?.message ?? "Gagal membuat fase")

  const phaseIdByName = new Map((createdPhases as { id: string; name: string }[]).map((p) => [p.name, p.id]))
  const taskRows: {
    phase_id: string
    title: string
    done: boolean
    priority: Priority
    order: number
    notes: string
    group_name: string | null
  }[] = []

  for (const name of PHASE_NAMES) {
    const phaseId = phaseIdByName.get(name)
    if (!phaseId) continue
    template[name].forEach((task, index) => {
      taskRows.push({
        phase_id: phaseId,
        title: task.title,
        done: false,
        priority: "medium",
        order: index,
        notes: "",
        group_name: task.group ?? null,
      })
    })
  }

  if (taskRows.length > 0) {
    const { error: tasksErr } = await supabase.from("tasks").insert(taskRows)
    if (tasksErr) throw new Error(tasksErr.message)
  }

  await logActivity(userId, projectId, `Project "${input.name}" dibuat`)
  return projectId
}

export async function listProjectSummaries(userId: string): Promise<ProjectSummary[]> {
  const supabase = await createSupabaseServerClient()
  const { data: projectData, error: projErr } = await supabase
    .from("projects")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
  if (projErr) throw new Error(projErr.message)

  const projects = (projectData ?? []) as PgProjectRow[]
  if (projects.length === 0) return []

  const projectIds = projects.map((p) => p.id)
  const { data: phaseData, error: phaseErr } = await supabase
    .from("phases")
    .select("*")
    .in("project_id", projectIds)
    .order("order", { ascending: true })
  if (phaseErr) throw new Error(phaseErr.message)

  const phases = (phaseData ?? []) as PgPhaseRow[]
  const phaseIds = phases.map((ph) => ph.id)

  let tasks: { phase_id: string; done: boolean }[] = []
  if (phaseIds.length > 0) {
    const { data: taskData, error: taskErr } = await supabase
      .from("tasks")
      .select("phase_id, done")
      .in("phase_id", phaseIds)
    if (taskErr) throw new Error(taskErr.message)
    tasks = (taskData ?? []) as { phase_id: string; done: boolean }[]
  }

  const tasksByPhase = new Map<string, { done: boolean }[]>()
  for (const task of tasks) {
    const list = tasksByPhase.get(task.phase_id) ?? []
    list.push({ done: task.done })
    tasksByPhase.set(task.phase_id, list)
  }

  const phasesByProject = new Map<string, PgPhaseRow[]>()
  for (const phase of phases) {
    const list = phasesByProject.get(phase.project_id) ?? []
    list.push(phase)
    phasesByProject.set(phase.project_id, list)
  }

  return projects.map((row) => {
    const projectPhases = phasesByProject.get(row.id) ?? []
    let doneTasks = 0
    let totalTasks = 0
    for (const phase of projectPhases) {
      const phaseTasks = tasksByPhase.get(phase.id) ?? []
      totalTasks += phaseTasks.length
      doneTasks += phaseTasks.filter((t) => t.done).length
    }
    const active = projectPhases.find((p) => p.status !== "completed") ?? projectPhases[projectPhases.length - 1]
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

export async function getProjectDetail(userId: string, projectId: string): Promise<ProjectDetail | null> {
  const supabase = await createSupabaseServerClient()
  const { data: projectData, error: projErr } = await supabase
    .from("projects")
    .select("*")
    .eq("id", projectId)
    .eq("user_id", userId)
    .maybeSingle()
  if (projErr) throw new Error(projErr.message)
  if (!projectData) return null

  const project = toProject(projectData as PgProjectRow)

  const { data: phaseData, error: phaseErr } = await supabase
    .from("phases")
    .select("*")
    .eq("project_id", projectId)
    .order("order", { ascending: true })
  if (phaseErr) throw new Error(phaseErr.message)

  const phaseRows = (phaseData ?? []) as PgPhaseRow[]
  const phaseIds = phaseRows.map((p) => p.id)

  let taskRows: PgTaskRow[] = []
  if (phaseIds.length > 0) {
    const { data: taskData, error: taskErr } = await supabase
      .from("tasks")
      .select("*")
      .in("phase_id", phaseIds)
      .order("order", { ascending: true })
      .order("created_at", { ascending: true })
    if (taskErr) throw new Error(taskErr.message)
    taskRows = (taskData ?? []) as PgTaskRow[]
  }

  const tasksByPhase = new Map<string, Task[]>()
  for (const row of taskRows) {
    const list = tasksByPhase.get(row.phase_id) ?? []
    list.push(toTask(row))
    tasksByPhase.set(row.phase_id, list)
  }

  let doneTasks = 0
  let totalTasks = 0
  const phases: PhaseDetail[] = phaseRows.map((row, index) => {
    const tasks = tasksByPhase.get(row.id) ?? []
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

export async function toggleTask(userId: string, taskId: string): Promise<void> {
  const owner = await ownerOfTask(taskId)
  if (!owner || owner.userId !== userId) throw new Error("Not found")

  const supabase = await createSupabaseServerClient()
  const { error } = await supabase.from("tasks").update({ done: !owner.done }).eq("id", taskId)
  if (error) throw new Error(error.message)

  await recomputePhase(owner.phaseId)
  await logActivity(
    userId,
    owner.projectId,
    `${owner.done ? "Membuka centang" : "Mencentang"} to-do "${owner.title}"`
  )
}

export async function addTask(userId: string, phaseId: string, title: string, priority: Priority = "medium"): Promise<void> {
  const owner = await ownerOfPhase(phaseId)
  if (!owner || owner.userId !== userId) throw new Error("Not found")

  const supabase = await createSupabaseServerClient()
  const { data: maxRow, error: maxErr } = await supabase
    .from("tasks")
    .select("order")
    .eq("phase_id", phaseId)
    .order("order", { ascending: false })
    .limit(1)
    .maybeSingle()
  if (maxErr) throw new Error(maxErr.message)

  const nextOrder = ((maxRow as { order: number } | null)?.order ?? -1) + 1
  const { error } = await supabase.from("tasks").insert({
    phase_id: phaseId,
    title,
    done: false,
    priority,
    order: nextOrder,
    notes: "",
    group_name: null,
  })
  if (error) throw new Error(error.message)

  await recomputePhase(phaseId)
  await logActivity(userId, owner.projectId, `Menambah to-do "${title}"`)
}

export async function updateTask(
  userId: string,
  taskId: string,
  patch: { title?: string; priority?: Priority; notes?: string }
): Promise<void> {
  const owner = await ownerOfTask(taskId)
  if (!owner || owner.userId !== userId) throw new Error("Not found")

  const updates: { title?: string; priority?: Priority; notes?: string } = {}
  if (patch.title !== undefined) updates.title = patch.title
  if (patch.priority !== undefined) updates.priority = patch.priority
  if (patch.notes !== undefined) updates.notes = patch.notes
  if (Object.keys(updates).length === 0) return

  const supabase = await createSupabaseServerClient()
  const { error } = await supabase.from("tasks").update(updates).eq("id", taskId)
  if (error) throw new Error(error.message)

  await logActivity(userId, owner.projectId, `Mengubah to-do "${patch.title ?? owner.title}"`)
}

export async function deleteTask(userId: string, taskId: string): Promise<void> {
  const owner = await ownerOfTask(taskId)
  if (!owner || owner.userId !== userId) throw new Error("Not found")

  const supabase = await createSupabaseServerClient()
  const { error } = await supabase.from("tasks").delete().eq("id", taskId)
  if (error) throw new Error(error.message)

  await recomputePhase(owner.phaseId)
  await logActivity(userId, owner.projectId, `Menghapus to-do "${owner.title}"`)
}

export async function moveTask(userId: string, taskId: string, direction: "up" | "down"): Promise<void> {
  const owner = await ownerOfTask(taskId)
  if (!owner || owner.userId !== userId) throw new Error("Not found")

  const supabase = await createSupabaseServerClient()
  const query = supabase
    .from("tasks")
    .select("id, order")
    .eq("phase_id", owner.phaseId)

  const { data: neighbour, error: nErr } = await (
    direction === "up"
      ? query.lt("order", owner.order).order("order", { ascending: false })
      : query.gt("order", owner.order).order("order", { ascending: true })
  )
    .limit(1)
    .maybeSingle()

  if (nErr) throw new Error(nErr.message)
  if (!neighbour) return

  const nb = neighbour as { id: string; order: number }
  const { error: e1 } = await supabase.from("tasks").update({ order: nb.order }).eq("id", taskId)
  if (e1) throw new Error(e1.message)
  const { error: e2 } = await supabase.from("tasks").update({ order: owner.order }).eq("id", nb.id)
  if (e2) throw new Error(e2.message)

  await logActivity(userId, owner.projectId, `Mengubah urutan to-do "${owner.title}"`)
}

export async function setPhaseNotes(userId: string, phaseId: string, notes: string): Promise<void> {
  const owner = await ownerOfPhase(phaseId)
  if (!owner || owner.userId !== userId) throw new Error("Not found")

  const supabase = await createSupabaseServerClient()
  const { error } = await supabase.from("phases").update({ notes }).eq("id", phaseId)
  if (error) throw new Error(error.message)

  await logActivity(userId, owner.projectId, `Menyimpan catatan fase ${owner.name}`)
}

export async function setPhaseDeadline(userId: string, phaseId: string, deadline: string | null): Promise<void> {
  const owner = await ownerOfPhase(phaseId)
  if (!owner || owner.userId !== userId) throw new Error("Not found")

  const clean = normalizeDeadline(deadline)
  const supabase = await createSupabaseServerClient()
  const { error } = await supabase.from("phases").update({ deadline: clean }).eq("id", phaseId)
  if (error) throw new Error(error.message)

  await logActivity(
    userId,
    owner.projectId,
    clean ? `Menetapkan deadline fase ${owner.name}: ${clean}` : `Menghapus deadline fase ${owner.name}`
  )
}

export async function setPhasePrompt(userId: string, phaseId: string, prompt: string): Promise<void> {
  const owner = await ownerOfPhase(phaseId)
  if (!owner || owner.userId !== userId) throw new Error("Not found")

  const supabase = await createSupabaseServerClient()
  const { error } = await supabase.from("phases").update({ prompt }).eq("id", phaseId)
  if (error) throw new Error(error.message)

  await logActivity(userId, owner.projectId, `Menyimpan prompt coding agent fase ${owner.name}`)
}

export async function setPhaseLock(userId: string, projectId: string, phaseLock: boolean): Promise<void> {
  if ((await ownerOfProject(projectId)) !== userId) throw new Error("Not found")

  const supabase = await createSupabaseServerClient()
  const { error } = await supabase.from("projects").update({ phase_lock: phaseLock }).eq("id", projectId)
  if (error) throw new Error(error.message)

  await logActivity(
    userId,
    projectId,
    phaseLock ? "Mengaktifkan kunci fase berurutan" : "Mematikan kunci fase berurutan"
  )
}

export async function deleteProject(userId: string, projectId: string): Promise<void> {
  if ((await ownerOfProject(projectId)) !== userId) throw new Error("Not found")

  const supabase = await createSupabaseServerClient()
  const { error } = await supabase.from("projects").delete().eq("id", projectId).eq("user_id", userId)
  if (error) throw new Error(error.message)
}

export async function updateProject(
  userId: string,
  projectId: string,
  patch: Partial<Pick<NewProjectInput, "name" | "description" | "techStack" | "deadline">>
): Promise<void> {
  if ((await ownerOfProject(projectId)) !== userId) throw new Error("Not found")

  const updates: { name?: string; description?: string; tech_stack?: string; deadline?: string | null } = {}
  if (patch.name !== undefined) updates.name = patch.name
  if (patch.description !== undefined) updates.description = patch.description
  if (patch.techStack !== undefined) updates.tech_stack = patch.techStack
  if (patch.deadline !== undefined) updates.deadline = normalizeDeadline(patch.deadline)
  if (Object.keys(updates).length === 0) return

  const supabase = await createSupabaseServerClient()
  const { error } = await supabase.from("projects").update(updates).eq("id", projectId)
  if (error) throw new Error(error.message)

  await logActivity(userId, projectId, "Mengubah pengaturan project")
}

export async function duplicateProject(userId: string, projectId: string): Promise<string | null> {
  const supabase = await createSupabaseServerClient()
  const { data: sourceData, error: srcErr } = await supabase
    .from("projects")
    .select("*")
    .eq("id", projectId)
    .eq("user_id", userId)
    .maybeSingle()
  if (srcErr) throw new Error(srcErr.message)
  if (!sourceData) return null

  const source = sourceData as PgProjectRow

  const { data: phaseData, error: phErr } = await supabase
    .from("phases")
    .select("*")
    .eq("project_id", projectId)
    .order("order", { ascending: true })
  if (phErr) throw new Error(phErr.message)
  const sourcePhases = (phaseData ?? []) as PgPhaseRow[]

  const sourcePhaseIds = sourcePhases.map((p) => p.id)
  let sourceTasks: PgTaskRow[] = []
  if (sourcePhaseIds.length > 0) {
    const { data: taskData, error: tErr } = await supabase
      .from("tasks")
      .select("*")
      .in("phase_id", sourcePhaseIds)
      .order("order", { ascending: true })
      .order("created_at", { ascending: true })
    if (tErr) throw new Error(tErr.message)
    sourceTasks = (taskData ?? []) as PgTaskRow[]
  }

  const { data: createdProj, error: newProjErr } = await supabase
    .from("projects")
    .insert({
      user_id: userId,
      name: `${source.name} (salinan)`,
      description: source.description,
      app_type: source.app_type,
      tech_stack: source.tech_stack,
      deadline: normalizeDeadline(source.deadline),
      phase_lock: source.phase_lock,
    })
    .select("id")
    .single()
  if (newProjErr || !createdProj) throw new Error(newProjErr?.message ?? "Gagal menduplikasi project")

  const newId = (createdProj as { id: string }).id

  if (sourcePhases.length > 0) {
    const newPhasePayloads = sourcePhases.map((p) => ({
      project_id: newId,
      name: p.name,
      order: p.order,
      status: "pending" as const,
      notes: p.notes,
      deadline: normalizeDeadline(p.deadline),
      prompt: p.prompt,
    }))
    const { data: createdPhases, error: newPhErr } = await supabase
      .from("phases")
      .insert(newPhasePayloads)
      .select("id, order")
    if (newPhErr || !createdPhases) throw new Error(newPhErr?.message ?? "Gagal menduplikasi fase")

    const newPhaseIdByOrder = new Map((createdPhases as { id: string; order: number }[]).map((p) => [p.order, p.id]))
    const orderByOldPhaseId = new Map(sourcePhases.map((p) => [p.id, p.order]))

    const newTaskPayloads: {
      phase_id: string
      title: string
      done: boolean
      priority: Priority
      order: number
      notes: string
      group_name: string | null
    }[] = []

    for (const task of sourceTasks) {
      const order = orderByOldPhaseId.get(task.phase_id)
      const newPhaseId = order !== undefined ? newPhaseIdByOrder.get(order) : undefined
      if (!newPhaseId) continue
      newTaskPayloads.push({
        phase_id: newPhaseId,
        title: task.title,
        done: false,
        priority: task.priority,
        order: task.order,
        notes: task.notes,
        group_name: task.group_name,
      })
    }

    if (newTaskPayloads.length > 0) {
      const { error: newTaskErr } = await supabase.from("tasks").insert(newTaskPayloads)
      if (newTaskErr) throw new Error(newTaskErr.message)
    }
  }

  await logActivity(userId, newId, `Project diduplikasi dari "${source.name}"`)
  return newId
}

export async function saveProjectAsTemplate(userId: string, projectId: string): Promise<boolean> {
  const supabase = await createSupabaseServerClient()
  const { data: projectData, error: projErr } = await supabase
    .from("projects")
    .select("*")
    .eq("id", projectId)
    .eq("user_id", userId)
    .maybeSingle()
  if (projErr) throw new Error(projErr.message)
  if (!projectData) return false

  const project = projectData as PgProjectRow

  const { data: phaseData, error: phErr } = await supabase
    .from("phases")
    .select("id, name, order")
    .eq("project_id", projectId)
    .order("order", { ascending: true })
  if (phErr) throw new Error(phErr.message)
  const phases = (phaseData ?? []) as { id: string; name: string; order: number }[]

  const phaseIds = phases.map((p) => p.id)
  let taskRows: { phase_id: string; title: string; group_name: string | null }[] = []
  if (phaseIds.length > 0) {
    const { data: tData, error: tErr } = await supabase
      .from("tasks")
      .select("phase_id, title, group_name")
      .in("phase_id", phaseIds)
      .order("order", { ascending: true })
      .order("created_at", { ascending: true })
    if (tErr) throw new Error(tErr.message)
    taskRows = (tData ?? []) as { phase_id: string; title: string; group_name: string | null }[]
  }

  const tasksByPhase = new Map<string, TemplateTask[]>()
  for (const t of taskRows) {
    const cleanTitle = t.title.trim()
    if (!cleanTitle) continue
    const list = tasksByPhase.get(t.phase_id) ?? []
    list.push(t.group_name ? { title: cleanTitle, group: t.group_name } : { title: cleanTitle })
    tasksByPhase.set(t.phase_id, list)
  }

  const now = new Date().toISOString()
  const upserts = phases
    .filter((p) => (PHASE_NAMES as readonly string[]).includes(p.name))
    .map((p) => ({
      user_id: userId,
      app_type: project.app_type,
      phase_name: p.name,
      default_tasks: tasksByPhase.get(p.id) ?? [],
      updated_at: now,
    }))

  if (upserts.length > 0) {
    const { error: upErr } = await supabase
      .from("templates")
      .upsert(upserts, { onConflict: "user_id,app_type,phase_name" })
    if (upErr) throw new Error(upErr.message)
  }

  await logActivity(userId, projectId, `Menyimpan project sebagai template ${project.app_type}`)
  return true
}

export async function getTemplateForAppType(userId: string, appType: AppType): Promise<Template> {
  const supabase = await createSupabaseServerClient()
  const fallback = templateFor(appType)
  const { data, error } = await supabase
    .from("templates")
    .select("phase_name, default_tasks")
    .eq("user_id", userId)
    .eq("app_type", appType)
  if (error) throw new Error(error.message)

  const byPhase = new Map(((data ?? []) as PgTemplateRow[]).map((r) => [r.phase_name, r.default_tasks]))
  const result = {} as Template
  for (const phaseName of PHASE_NAMES) {
    const raw = byPhase.get(phaseName)
    result[phaseName] = raw !== undefined ? normalizeTemplateTasks(raw, fallback[phaseName]) : [...fallback[phaseName]]
  }
  return result
}

async function getPhaseTemplateTasks(userId: string, appType: AppType, phaseName: PhaseName): Promise<TemplateTask[]> {
  const supabase = await createSupabaseServerClient()
  const fallback = templateFor(appType)[phaseName]
  const { data, error } = await supabase
    .from("templates")
    .select("default_tasks")
    .eq("user_id", userId)
    .eq("app_type", appType)
    .eq("phase_name", phaseName)
    .maybeSingle()
  if (error) throw new Error(error.message)
  if (!data) return [...fallback]
  return normalizeTemplateTasks((data as { default_tasks: unknown }).default_tasks, fallback)
}

async function savePhaseTemplateTasks(
  userId: string,
  appType: AppType,
  phaseName: PhaseName,
  tasks: TemplateTask[]
): Promise<void> {
  const supabase = await createSupabaseServerClient()
  const { error } = await supabase.from("templates").upsert(
    {
      user_id: userId,
      app_type: appType,
      phase_name: phaseName,
      default_tasks: tasks,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,app_type,phase_name" }
  )
  if (error) throw new Error(error.message)
}

export async function addTemplateTask(
  userId: string,
  appType: AppType,
  phaseName: PhaseName,
  title: string
): Promise<void> {
  const clean = title.trim()
  if (!clean) return
  const tasks = await getPhaseTemplateTasks(userId, appType, phaseName)
  tasks.push({ title: clean })
  await savePhaseTemplateTasks(userId, appType, phaseName, tasks)
}

export async function updateTemplateTask(
  userId: string,
  appType: AppType,
  phaseName: PhaseName,
  index: number,
  title: string
): Promise<void> {
  const clean = title.trim()
  if (!clean) return
  const tasks = await getPhaseTemplateTasks(userId, appType, phaseName)
  if (index < 0 || index >= tasks.length) return
  const existing = tasks[index]
  tasks[index] = existing.group ? { title: clean, group: existing.group } : { title: clean }
  await savePhaseTemplateTasks(userId, appType, phaseName, tasks)
}

export async function deleteTemplateTask(
  userId: string,
  appType: AppType,
  phaseName: PhaseName,
  index: number
): Promise<void> {
  const tasks = await getPhaseTemplateTasks(userId, appType, phaseName)
  if (index < 0 || index >= tasks.length) return
  tasks.splice(index, 1)
  await savePhaseTemplateTasks(userId, appType, phaseName, tasks)
}

export async function moveTemplateTask(
  userId: string,
  appType: AppType,
  phaseName: PhaseName,
  index: number,
  direction: "up" | "down"
): Promise<void> {
  const tasks = await getPhaseTemplateTasks(userId, appType, phaseName)
  const target = direction === "up" ? index - 1 : index + 1
  if (index < 0 || index >= tasks.length || target < 0 || target >= tasks.length) return
  ;[tasks[index], tasks[target]] = [tasks[target], tasks[index]]
  await savePhaseTemplateTasks(userId, appType, phaseName, tasks)
}

export async function resetTemplateForAppType(userId: string, appType: AppType): Promise<void> {
  const supabase = await createSupabaseServerClient()
  const { error } = await supabase
    .from("templates")
    .delete()
    .eq("user_id", userId)
    .eq("app_type", appType)
  if (error) throw new Error(error.message)
}

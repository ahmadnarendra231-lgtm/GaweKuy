"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import {
  authenticateUser,
  endSession,
  registerUser,
  requireUser,
  startSession,
} from "@/lib/auth"
import {
  addTask,
  addTemplateTask,
  createProject,
  deleteProject,
  deleteTask,
  deleteTemplateTask,
  duplicateProject,
  getProjectDetail,
  moveTask,
  moveTemplateTask,
  resetTemplateForAppType,
  saveProjectAsTemplate,
  setPhaseDeadline,
  setPhaseLock,
  setPhaseNotes,
  setPhasePrompt,
  toggleTask,
  updateProject,
  updateTask,
  updateTemplateTask,
} from "@/lib/data"
import { PHASE_NAMES, type PhaseName } from "@/lib/templates"
import { composePhasePrompt } from "@/lib/prompt"
import { APP_TYPES, type AppType, type Priority } from "@/lib/types"

function fail(path: string, message: string): never {
  redirect(`${path}?error=${encodeURIComponent(message)}`)
}

export async function registerAction(formData: FormData): Promise<void> {
  const name = String(formData.get("name") ?? "").trim()
  const email = String(formData.get("email") ?? "").trim().toLowerCase()
  const password = String(formData.get("password") ?? "")
  const confirm = String(formData.get("confirm") ?? "")

  if (!name || !email || !password) fail("/register", "Semua kolom wajib diisi")
  if (password.length < 8) fail("/register", "Password minimal 8 karakter")
  if (password !== confirm) fail("/register", "Konfirmasi password tidak sama")

  let user
  try {
    user = await registerUser(name, email, password)
  } catch (err) {
    if (err instanceof Error && err.message === "EMAIL_CONFIRMATION_REQUIRED") {
      fail("/login", "Akun dibuat. Cek email Anda untuk verifikasi sebelum login.")
    }
    const msg = err instanceof Error && err.message ? err.message : "Email sudah terdaftar"
    fail("/register", msg)
  }

  await startSession(user.id)
  redirect("/dashboard")
}

export async function loginAction(formData: FormData): Promise<void> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase()
  const password = String(formData.get("password") ?? "")
  if (!email || !password) fail("/login", "Email dan password wajib diisi")

  const user = await authenticateUser(email, password)
  if (!user) fail("/login", "Email atau password salah")

  await startSession(user.id)
  redirect("/dashboard")
}

export async function logoutAction(): Promise<void> {
  await endSession()
  redirect("/login")
}

export async function createProjectAction(formData: FormData): Promise<void> {
  const user = await requireUser()
  const name = String(formData.get("name") ?? "").trim()
  if (!name) fail("/dashboard", "Nama project wajib diisi")

  const appType = (String(formData.get("appType") ?? "web_app") as AppType) ?? "web_app"
  const id = await createProject(user.id, {
    name,
    description: String(formData.get("description") ?? "").trim(),
    appType,
    techStack: String(formData.get("techStack") ?? "").trim(),
    deadline: String(formData.get("deadline") ?? "").trim() || null,
    phaseLock: formData.get("phaseLock") !== null,
  })

  revalidatePath("/dashboard")
  redirect(`/projects/${id}`)
}

export async function updateProjectAction(formData: FormData): Promise<void> {
  const user = await requireUser()
  const projectId = String(formData.get("projectId") ?? "")
  await updateProject(user.id, projectId, {
    name: String(formData.get("name") ?? "").trim() || undefined,
    description: String(formData.get("description") ?? "").trim(),
    techStack: String(formData.get("techStack") ?? "").trim(),
    deadline: String(formData.get("deadline") ?? "").trim() || null,
  })
  revalidatePath(`/projects/${projectId}`)
  revalidatePath("/dashboard")
}

export async function deleteProjectAction(formData: FormData): Promise<void> {
  const user = await requireUser()
  await deleteProject(user.id, String(formData.get("projectId") ?? ""))
  revalidatePath("/dashboard")
  redirect("/dashboard")
}

export async function setPhaseLockAction(formData: FormData): Promise<void> {
  const user = await requireUser()
  const projectId = String(formData.get("projectId") ?? "")
  await setPhaseLock(user.id, projectId, formData.get("phaseLock") === "on")
  revalidatePath(`/projects/${projectId}`)
}

export async function toggleTaskAction(formData: FormData): Promise<void> {
  const user = await requireUser()
  const projectId = String(formData.get("projectId") ?? "")
  await toggleTask(user.id, String(formData.get("taskId") ?? ""))
  revalidatePath(`/projects/${projectId}`)
  revalidatePath("/dashboard")
}

export async function addTaskAction(formData: FormData): Promise<void> {
  const user = await requireUser()
  const projectId = String(formData.get("projectId") ?? "")
  const phaseId = String(formData.get("phaseId") ?? "")
  const title = String(formData.get("title") ?? "").trim()
  const priority = (String(formData.get("priority") ?? "medium") as Priority) ?? "medium"
  if (title) await addTask(user.id, phaseId, title, priority)
  revalidatePath(`/projects/${projectId}`)
  revalidatePath("/dashboard")
}

export async function updateTaskAction(formData: FormData): Promise<void> {
  const user = await requireUser()
  const projectId = String(formData.get("projectId") ?? "")
  const taskId = String(formData.get("taskId") ?? "")
  const title = String(formData.get("title") ?? "").trim()
  const priority = String(formData.get("priority") ?? "medium") as Priority
  const notes = String(formData.get("notes") ?? "")
  await updateTask(user.id, taskId, { title: title || undefined, priority, notes })
  revalidatePath(`/projects/${projectId}`)
}

export async function deleteTaskAction(formData: FormData): Promise<void> {
  const user = await requireUser()
  const projectId = String(formData.get("projectId") ?? "")
  await deleteTask(user.id, String(formData.get("taskId") ?? ""))
  revalidatePath(`/projects/${projectId}`)
  revalidatePath("/dashboard")
}

export async function moveTaskAction(formData: FormData): Promise<void> {
  const user = await requireUser()
  const projectId = String(formData.get("projectId") ?? "")
  const direction = String(formData.get("direction") ?? "up") === "down" ? "down" : "up"
  await moveTask(user.id, String(formData.get("taskId") ?? ""), direction)
  revalidatePath(`/projects/${projectId}`)
}

export async function savePhaseNotesAction(formData: FormData): Promise<void> {
  const user = await requireUser()
  const projectId = String(formData.get("projectId") ?? "")
  await setPhaseNotes(user.id, String(formData.get("phaseId") ?? ""), String(formData.get("notes") ?? ""))
  revalidatePath(`/projects/${projectId}`)
}

export async function setPhaseDeadlineAction(formData: FormData): Promise<void> {
  const user = await requireUser()
  const projectId = String(formData.get("projectId") ?? "")
  const deadline = String(formData.get("deadline") ?? "").trim() || null
  await setPhaseDeadline(user.id, String(formData.get("phaseId") ?? ""), deadline)
  revalidatePath(`/projects/${projectId}`)
  revalidatePath("/dashboard")
}

export async function savePhasePromptAction(formData: FormData): Promise<void> {
  const user = await requireUser()
  const projectId = String(formData.get("projectId") ?? "")
  await setPhasePrompt(user.id, String(formData.get("phaseId") ?? ""), String(formData.get("prompt") ?? ""))
  revalidatePath(`/projects/${projectId}`)
}

export async function generatePhasePromptAction(formData: FormData): Promise<void> {
  const user = await requireUser()
  const projectId = String(formData.get("projectId") ?? "")
  const phaseId = String(formData.get("phaseId") ?? "")
  const detail = await getProjectDetail(user.id, projectId)
  const phase = detail?.phases.find((p) => p.id === phaseId)
  if (!detail || !phase) fail("/dashboard", "Project tidak ditemukan")

  const prompt = composePhasePrompt({
    projectName: detail.project.name,
    projectDescription: detail.project.description,
    appType: detail.project.appType,
    techStack: detail.project.techStack,
    phaseName: phase.name,
    phaseNotes: phase.notes,
    tasks: phase.tasks.map((t) => ({ title: t.title, done: t.done })),
  })
  await setPhasePrompt(user.id, phaseId, prompt)
  revalidatePath(`/projects/${projectId}`)
}

export async function duplicateProjectAction(formData: FormData): Promise<void> {
  const user = await requireUser()
  const projectId = String(formData.get("projectId") ?? "")
  const copyId = await duplicateProject(user.id, projectId)
  revalidatePath("/dashboard")
  redirect(copyId ? `/projects/${copyId}` : "/dashboard")
}

export async function saveAsTemplateAction(formData: FormData): Promise<void> {
  const user = await requireUser()
  const projectId = String(formData.get("projectId") ?? "")
  const saved = await saveProjectAsTemplate(user.id, projectId)
  revalidatePath(`/projects/${projectId}`)
  revalidatePath("/templates")
  redirect(`/projects/${projectId}?notice=${saved ? "template" : "gagal"}`)
}

function parseAppType(raw: FormDataEntryValue | null): AppType {
  const val = String(raw ?? "")
  return APP_TYPES.some((t) => t.value === val) ? (val as AppType) : "web_app"
}

function parsePhaseName(raw: FormDataEntryValue | null): PhaseName | null {
  const val = String(raw ?? "")
  return (PHASE_NAMES as readonly string[]).includes(val) ? (val as PhaseName) : null
}

// Templates are global to the app's single-user scope in local mode, so a session guard via requireUser() is sufficient.
export async function addTemplateTaskAction(formData: FormData): Promise<void> {
  const user = await requireUser()
  const appType = parseAppType(formData.get("appType"))
  const phaseName = parsePhaseName(formData.get("phaseName"))
  const title = String(formData.get("title") ?? "").trim()
  if (phaseName && title) await addTemplateTask(user.id, appType, phaseName, title)
  revalidatePath("/templates")
}

export async function updateTemplateTaskAction(formData: FormData): Promise<void> {
  const user = await requireUser()
  const appType = parseAppType(formData.get("appType"))
  const phaseName = parsePhaseName(formData.get("phaseName"))
  const index = Number(formData.get("index"))
  const title = String(formData.get("title") ?? "").trim()
  if (phaseName && Number.isInteger(index) && title) await updateTemplateTask(user.id, appType, phaseName, index, title)
  revalidatePath("/templates")
}

export async function deleteTemplateTaskAction(formData: FormData): Promise<void> {
  const user = await requireUser()
  const appType = parseAppType(formData.get("appType"))
  const phaseName = parsePhaseName(formData.get("phaseName"))
  const index = Number(formData.get("index"))
  if (phaseName && Number.isInteger(index)) await deleteTemplateTask(user.id, appType, phaseName, index)
  revalidatePath("/templates")
}

export async function moveTemplateTaskAction(formData: FormData): Promise<void> {
  const user = await requireUser()
  const appType = parseAppType(formData.get("appType"))
  const phaseName = parsePhaseName(formData.get("phaseName"))
  const index = Number(formData.get("index"))
  const direction = String(formData.get("direction") ?? "up") === "down" ? "down" : "up"
  if (phaseName && Number.isInteger(index)) await moveTemplateTask(user.id, appType, phaseName, index, direction)
  revalidatePath("/templates")
}

export async function resetTemplateAction(formData: FormData): Promise<void> {
  const user = await requireUser()
  const appType = parseAppType(formData.get("appType"))
  await resetTemplateForAppType(user.id, appType)
  revalidatePath("/templates")
  redirect(`/templates?appType=${appType}`)
}

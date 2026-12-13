import { isSupabaseEnabled } from "./supabase"
import * as sqlite from "./drivers/sqlite"
import * as supabase from "./drivers/supabase"
import type { PhaseName, Template } from "./templates"
import type { Activity, AppType, Priority, ProjectDetail, ProjectSummary } from "./types"

export type { NewProjectInput } from "./drivers/sqlite"

export async function recomputePhase(phaseId: string): Promise<void> {
  return isSupabaseEnabled() ? supabase.recomputePhase(phaseId) : sqlite.recomputePhase(phaseId)
}

export async function logActivity(userId: string, projectId: string, message: string): Promise<void> {
  return isSupabaseEnabled()
    ? supabase.logActivity(userId, projectId, message)
    : sqlite.logActivity(userId, projectId, message)
}

export async function listActivities(userId: string, projectId: string, limit = 40): Promise<Activity[]> {
  return isSupabaseEnabled()
    ? supabase.listActivities(userId, projectId, limit)
    : sqlite.listActivities(userId, projectId, limit)
}

export async function createProject(userId: string, input: sqlite.NewProjectInput): Promise<string> {
  return isSupabaseEnabled() ? supabase.createProject(userId, input) : sqlite.createProject(userId, input)
}

export async function listProjectSummaries(userId: string): Promise<ProjectSummary[]> {
  return isSupabaseEnabled() ? supabase.listProjectSummaries(userId) : sqlite.listProjectSummaries(userId)
}

export async function getProjectDetail(userId: string, projectId: string): Promise<ProjectDetail | null> {
  return isSupabaseEnabled()
    ? supabase.getProjectDetail(userId, projectId)
    : sqlite.getProjectDetail(userId, projectId)
}

export async function toggleTask(userId: string, taskId: string): Promise<void> {
  return isSupabaseEnabled() ? supabase.toggleTask(userId, taskId) : sqlite.toggleTask(userId, taskId)
}

export async function addTask(
  userId: string,
  phaseId: string,
  title: string,
  priority: Priority = "medium"
): Promise<void> {
  return isSupabaseEnabled()
    ? supabase.addTask(userId, phaseId, title, priority)
    : sqlite.addTask(userId, phaseId, title, priority)
}

export async function updateTask(
  userId: string,
  taskId: string,
  patch: { title?: string; priority?: Priority; notes?: string }
): Promise<void> {
  return isSupabaseEnabled() ? supabase.updateTask(userId, taskId, patch) : sqlite.updateTask(userId, taskId, patch)
}

export async function deleteTask(userId: string, taskId: string): Promise<void> {
  return isSupabaseEnabled() ? supabase.deleteTask(userId, taskId) : sqlite.deleteTask(userId, taskId)
}

export async function moveTask(userId: string, taskId: string, direction: "up" | "down"): Promise<void> {
  return isSupabaseEnabled()
    ? supabase.moveTask(userId, taskId, direction)
    : sqlite.moveTask(userId, taskId, direction)
}

export async function setPhaseNotes(userId: string, phaseId: string, notes: string): Promise<void> {
  return isSupabaseEnabled()
    ? supabase.setPhaseNotes(userId, phaseId, notes)
    : sqlite.setPhaseNotes(userId, phaseId, notes)
}

export async function setPhaseDeadline(userId: string, phaseId: string, deadline: string | null): Promise<void> {
  return isSupabaseEnabled()
    ? supabase.setPhaseDeadline(userId, phaseId, deadline)
    : sqlite.setPhaseDeadline(userId, phaseId, deadline)
}

export async function setPhasePrompt(userId: string, phaseId: string, prompt: string): Promise<void> {
  return isSupabaseEnabled()
    ? supabase.setPhasePrompt(userId, phaseId, prompt)
    : sqlite.setPhasePrompt(userId, phaseId, prompt)
}

export async function setPhaseLock(userId: string, projectId: string, phaseLock: boolean): Promise<void> {
  return isSupabaseEnabled()
    ? supabase.setPhaseLock(userId, projectId, phaseLock)
    : sqlite.setPhaseLock(userId, projectId, phaseLock)
}

export async function deleteProject(userId: string, projectId: string): Promise<void> {
  return isSupabaseEnabled()
    ? supabase.deleteProject(userId, projectId)
    : sqlite.deleteProject(userId, projectId)
}

export async function updateProject(
  userId: string,
  projectId: string,
  patch: Partial<Pick<sqlite.NewProjectInput, "name" | "description" | "techStack" | "deadline">>
): Promise<void> {
  return isSupabaseEnabled()
    ? supabase.updateProject(userId, projectId, patch)
    : sqlite.updateProject(userId, projectId, patch)
}

export async function duplicateProject(userId: string, projectId: string): Promise<string | null> {
  return isSupabaseEnabled()
    ? supabase.duplicateProject(userId, projectId)
    : sqlite.duplicateProject(userId, projectId)
}

export async function saveProjectAsTemplate(userId: string, projectId: string): Promise<boolean> {
  return isSupabaseEnabled()
    ? supabase.saveProjectAsTemplate(userId, projectId)
    : sqlite.saveProjectAsTemplate(userId, projectId)
}

export async function getTemplateForAppType(userId: string, appType: AppType): Promise<Template> {
  return isSupabaseEnabled()
    ? supabase.getTemplateForAppType(userId, appType)
    : sqlite.getTemplateForAppType(userId, appType)
}

export async function addTemplateTask(
  userId: string,
  appType: AppType,
  phaseName: PhaseName,
  title: string
): Promise<void> {
  return isSupabaseEnabled()
    ? supabase.addTemplateTask(userId, appType, phaseName, title)
    : sqlite.addTemplateTask(userId, appType, phaseName, title)
}

export async function updateTemplateTask(
  userId: string,
  appType: AppType,
  phaseName: PhaseName,
  index: number,
  title: string
): Promise<void> {
  return isSupabaseEnabled()
    ? supabase.updateTemplateTask(userId, appType, phaseName, index, title)
    : sqlite.updateTemplateTask(userId, appType, phaseName, index, title)
}

export async function deleteTemplateTask(
  userId: string,
  appType: AppType,
  phaseName: PhaseName,
  index: number
): Promise<void> {
  return isSupabaseEnabled()
    ? supabase.deleteTemplateTask(userId, appType, phaseName, index)
    : sqlite.deleteTemplateTask(userId, appType, phaseName, index)
}

export async function moveTemplateTask(
  userId: string,
  appType: AppType,
  phaseName: PhaseName,
  index: number,
  direction: "up" | "down"
): Promise<void> {
  return isSupabaseEnabled()
    ? supabase.moveTemplateTask(userId, appType, phaseName, index, direction)
    : sqlite.moveTemplateTask(userId, appType, phaseName, index, direction)
}

export async function resetTemplateForAppType(userId: string, appType: AppType): Promise<void> {
  return isSupabaseEnabled()
    ? supabase.resetTemplateForAppType(userId, appType)
    : sqlite.resetTemplateForAppType(userId, appType)
}

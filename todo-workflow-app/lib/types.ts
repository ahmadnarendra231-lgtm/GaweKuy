export type Priority = "low" | "medium" | "high"
export type PhaseStatus = "pending" | "in-progress" | "completed"
export type AppType = "web_app" | "mobile_app" | "game" | "automation"

export interface User {
  id: string
  name: string
  email: string
}

export interface Project {
  id: string
  name: string
  description: string
  appType: AppType
  techStack: string
  deadline: string | null
  phaseLock: boolean
  createdAt: string
}

export interface Phase {
  id: string
  projectId: string
  name: string
  order: number
  status: PhaseStatus
  notes: string
  deadline: string | null
  prompt: string
}

export interface Task {
  id: string
  phaseId: string
  title: string
  done: boolean
  priority: Priority
  order: number
  notes: string
  group: string | null
}

export interface PhaseDetail extends Phase {
  tasks: Task[]
  progress: number
  locked: boolean
}

export interface ProjectSummary extends Project {
  activePhase: string
  activePhaseDeadline: string | null
  progress: number
  doneTasks: number
  totalTasks: number
}

export interface Activity {
  id: string
  projectId: string
  message: string
  createdAt: string
}

export interface ProjectDetail {
  project: Project
  phases: PhaseDetail[]
  progress: number
  doneTasks: number
  totalTasks: number
}

export const APP_TYPES: { value: AppType; label: string }[] = [
  { value: "web_app", label: "Web App" },
  { value: "mobile_app", label: "Mobile App" },
  { value: "game", label: "Game" },
  { value: "automation", label: "Otomasi" },
]

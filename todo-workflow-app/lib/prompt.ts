import type { AppType } from "./types"

const APP_LABEL: Record<AppType, string> = {
  web_app: "Web App",
  mobile_app: "Mobile App",
  game: "Game",
  automation: "Otomasi",
}

export interface PromptInput {
  projectName: string
  projectDescription: string
  appType: AppType
  techStack: string
  phaseName: string
  phaseNotes: string
  tasks: { title: string; done: boolean }[]
}

/** F12: build a ready-to-paste prompt for a coding agent from the project and phase data. */
export function composePhasePrompt(input: PromptInput): string {
  const stack = input.techStack.trim() || "belum ditentukan"
  const description = input.projectDescription.trim() || "-"
  const pending = input.tasks.filter((t) => !t.done)
  const list = (pending.length > 0 ? pending : input.tasks).map((t) => `- [ ] ${t.title}`).join("\n") || "- (belum ada to-do)"

  const lines = [
    `Kamu coding agent untuk project "${input.projectName}" (${APP_LABEL[input.appType]}).`,
    `Tech stack: ${stack}.`,
    `Deskripsi project: ${description}`,
    "",
    `Sekarang kerjakan fase ${input.phaseName}. To-do fase ini:`,
    list,
  ]

  if (input.phaseNotes.trim()) {
    lines.push("", `Catatan fase: ${input.phaseNotes.trim()}`)
  }

  lines.push(
    "",
    "Aturan:",
    "- Kerjakan hanya bagian fase ini, jangan lompat ke fase berikutnya.",
    "- Jelaskan file yang diubah dan cara mengujinya.",
    "- Berhenti dan tanya kalau ada keputusan produk yang belum jelas."
  )

  return lines.join("\n")
}

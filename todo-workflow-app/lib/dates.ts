export type DeadlineState = "overdue" | "today" | "soon" | "later"

export interface DeadlineInfo {
  state: DeadlineState
  days: number
  label: string
}

export function formatDate(value: string | null | undefined): string | null {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })
}

function startOfToday(): Date {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), now.getDate())
}

/** Reminder helper: compares a YYYY-MM-DD date with today (local time). */
export function deadlineInfo(value: string | null | undefined): DeadlineInfo | null {
  if (!value) return null
  const [year, month, day] = value.split("-").map(Number)
  if (!year || !month || !day) return null
  const target = new Date(year, month - 1, day)
  if (Number.isNaN(target.getTime())) return null

  const days = Math.round((target.getTime() - startOfToday().getTime()) / 86_400_000)
  if (days < 0) return { state: "overdue", days, label: `Telat ${Math.abs(days)} hari` }
  if (days === 0) return { state: "today", days, label: "Deadline hari ini" }
  if (days <= 3) return { state: "soon", days, label: `${days} hari lagi` }
  return { state: "later", days, label: `${days} hari lagi` }
}

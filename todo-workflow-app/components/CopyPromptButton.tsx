"use client"

import { useState } from "react"

export function CopyPromptButton({ targetId, fallback = "" }: { targetId: string; fallback?: string }) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    const el = document.getElementById(targetId)
    const value = el instanceof HTMLTextAreaElement ? el.value : el instanceof HTMLInputElement ? el.value : fallback
    if (!value) return
    try {
      await navigator.clipboard.writeText(value)
    } catch {
      if (el instanceof HTMLTextAreaElement) {
        el.select()
        document.execCommand("copy")
      }
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1500)
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
    >
      {copied ? "Tersalin" : "Copy"}
    </button>
  )
}

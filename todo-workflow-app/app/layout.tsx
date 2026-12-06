import type { Metadata } from "next"
import "./globals.css"

export const metadata: Metadata = {
  title: "To-Do Workflow",
  description: "Pipeline 6 fase untuk setiap project software: Planning sampai Deploy.",
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className="h-full antialiased">
      <body className="min-h-full bg-slate-50 text-slate-900">{children}</body>
    </html>
  )
}

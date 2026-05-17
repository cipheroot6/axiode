"use client"

import { useState } from "react"
import { getExportData } from "@/actions/export"
import { Button } from "@/components/ui/button"
import jsPDF from "jspdf"
import autoTable from "jspdf-autotable"

type ExportRow = {
  project: string
  language: string
  duration: string
  durationSeconds: number
  source: string
  notes: string
  startedAt: string
  endedAt: string
}

export function ExportButton({
  workspaceId,
  from,
  to,
  canExport,
}: {
  workspaceId: string
  from: Date
  to: Date
  canExport: boolean
}) {
  const [loading, setLoading] = useState(false)

  async function handleExport(format: "csv" | "pdf") {
    setLoading(true)
    try {
      const result = await getExportData(workspaceId, from, to)

      if ("error" in result) {
        alert(result.error)
        return
      }

      const rows = result as ExportRow[]
      if (format === "csv") exportCSV(rows, from, to)
      else exportPDF(rows, from, to)
    } finally {
      setLoading(false)
    }
  }

  if (!canExport) {
    return (
      <Button variant="outline" disabled title="Active subscription required to export">
        Export ↑ Subscription required
      </Button>
    )
  }

  return (
    <div className="flex gap-2">
      <Button variant="outline" onClick={() => handleExport("csv")} disabled={loading}>
        Export CSV
      </Button>
      <Button variant="outline" onClick={() => handleExport("pdf")} disabled={loading}>
        Export PDF
      </Button>
    </div>
  )
}

function exportCSV(rows: ExportRow[], from: Date, to: Date) {
  const headers = ["Project", "Language", "Duration", "Source", "Notes", "Started", "Ended"]
  const lines = [
    headers.join(","),
    ...rows.map((r) =>
      [
        `"${r.project}"`,
        `"${r.language}"`,
        `"${r.duration}"`,
        r.source,
        `"${r.notes.replace(/"/g, '""')}"`,
        r.startedAt,
        r.endedAt,
      ].join(",")
    ),
  ]

  const blob = new Blob([lines.join("\n")], { type: "text/csv" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = `devpulse-${from.toISOString().split("T")[0]}-to-${to.toISOString().split("T")[0]}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

function exportPDF(rows: ExportRow[], from: Date, to: Date) {
  const doc = new jsPDF()

  doc.setFontSize(16)
  doc.text("DevPulse — Coding Activity Report", 14, 20)
  doc.setFontSize(10)
  doc.text(
    `Period: ${from.toLocaleDateString()} – ${to.toLocaleDateString()}`,
    14,
    28
  )

  const totalSeconds = rows.reduce((sum, r) => sum + r.durationSeconds, 0)
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  doc.text(`Total time: ${hours}h ${minutes}m across ${rows.length} sessions`, 14, 35)

  autoTable(doc, {
    startY: 42,
    head: [["Project", "Language", "Duration", "Source", "Started"]],
    body: rows.map((r) => [
      r.project,
      r.language,
      r.duration,
      r.source,
      new Date(r.startedAt).toLocaleDateString(),
    ]),
    styles: { fontSize: 9 },
    headStyles: { fillColor: [20, 20, 20] },
  })

  doc.save(
    `devpulse-${from.toISOString().split("T")[0]}-to-${to.toISOString().split("T")[0]}.pdf`
  )
}

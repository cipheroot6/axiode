"use client"

import { useState } from "react"
import Link from "next/link"
import { getExportData } from "@/actions/export"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Upload, Sparkles, AlertCircle, FileSpreadsheet, FileText } from "lucide-react"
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
  const [isOpen, setIsOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  async function handleExport(format: "csv" | "pdf") {
    setLoading(true)
    try {
      const result = await getExportData(workspaceId, from.toISOString(), to.toISOString())

      if (!result.success) {
        const { toast } = await import("sonner")
        toast.error(result.error)
        return
      }

      const rows = result.data as ExportRow[]
      if (format === "csv") exportCSV(rows, from, to)
      else exportPDF(rows, from, to)
      setIsOpen(false)
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <Button
        variant="outline"
        onClick={() => setIsOpen(true)}
        className="flex items-center justify-center gap-1.5 border-white/[0.08] hover:bg-white/[0.04] text-white text-xs sm:text-sm py-1.5 sm:py-2 px-2.5 sm:px-4 rounded-lg font-medium transition-colors"
      >
        <Upload className="size-4" />
        Export
      </Button>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="border border-white/[0.08] bg-[#0c0c0e] text-white p-6 max-w-sm">
          {canExport ? (
            <>
              <DialogHeader>
                <DialogTitle className="text-xl font-bold flex items-center gap-2 text-white">
                  <Upload className="size-5 text-white" />
                  Export Coding Analytics
                </DialogTitle>
                <DialogDescription className="text-muted-foreground/80 mt-2">
                  Select your preferred format to export the last 30 days of coding activity data.
                </DialogDescription>
              </DialogHeader>

              <div className="my-4 space-y-3 rounded-xl border border-white/[0.04] bg-white/[0.01] p-4 text-xs font-medium">
                <div className="flex justify-between">
                  <span className="text-muted-foreground font-medium">Range</span>
                  <span className="text-white font-semibold">Last 30 Days</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground font-medium">Period</span>
                  <span className="text-white font-semibold">
                    {from.toLocaleDateString()} - {to.toLocaleDateString()}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 mb-2">
                <Button
                  variant="outline"
                  onClick={() => handleExport("csv")}
                  disabled={loading}
                  className="flex items-center justify-center gap-1.5 border-white/[0.08] bg-[#121214] hover:bg-white/[0.04] hover:text-white text-xs py-2 px-3"
                >
                  <FileSpreadsheet className="size-3.5 text-emerald-500 shrink-0" />
                  {loading ? "Exporting..." : "Export CSV"}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => handleExport("pdf")}
                  disabled={loading}
                  className="flex items-center justify-center gap-1.5 border-white/[0.08] bg-[#121214] hover:bg-white/[0.04] hover:text-white text-xs py-2 px-3"
                >
                  <FileText className="size-3.5 text-red-500 shrink-0" />
                  {loading ? "Exporting..." : "Export PDF"}
                </Button>
              </div>

              <DialogFooter className="mt-4">
                <Button
                  variant="ghost"
                  onClick={() => setIsOpen(false)}
                  className="text-muted-foreground hover:text-white hover:bg-white/[0.04]"
                >
                  Cancel
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle className="text-xl font-bold flex items-center gap-2 text-white">
                  <Sparkles className="size-5 text-white" />
                  Premium Export Feature
                </DialogTitle>
                <DialogDescription className="text-muted-foreground/80 mt-2">
                  Analytics data export is exclusive to DevPulse premium workspaces.
                </DialogDescription>
              </DialogHeader>

              <div className="my-4 flex gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-xs leading-relaxed text-white/80">
                <AlertCircle className="size-4 shrink-0 text-muted-foreground mt-0.5" />
                <p>
                  Upgrade your workspace to unlock professional CSV spreadsheets, comprehensive PDF reporting, and team collaboration utilities.
                </p>
              </div>

              <DialogFooter className="flex flex-col sm:flex-row gap-2 mt-4">
                <Button
                  variant="ghost"
                  onClick={() => setIsOpen(false)}
                  className="text-muted-foreground hover:text-white hover:bg-white/[0.04] sm:order-first"
                >
                  Close
                </Button>
                <Button asChild className="bg-white text-black hover:bg-white/90 font-semibold shadow-sm">
                  <Link href="/billing" onClick={() => setIsOpen(false)}>
                    Upgrade Workspace
                  </Link>
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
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

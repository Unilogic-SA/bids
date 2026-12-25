"use client"
/* eslint-disable react-hooks/purity */
import { useEffect, useState } from "react"
import { BidPanel } from "@/components/workspace/bid-panel"
import { WorkspaceBoard } from "@/components/workspace/workspace-board"
import { BidFileUploads, bidFileUploads } from "@/lib/workspace/file-uploads"
import { bidFileExtension, type BidFile } from "@/lib/workspace/files"
import { DEFAULT_STATUSES } from "@/lib/workspace/statuses"
import type { WorkspaceEntry } from "@/lib/workspace/types"

const C = "11111111-1111-4111-8111-111111111111", B = "22222222-2222-4222-8222-222222222222"
const ME = "33333333-3333-4333-8333-333333333333", T = "44444444-4444-4444-8444-444444444444"
const f = (n: number, name: string, size: number, by: string | null, at: string): BidFile => ({ id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`, name, extension: bidFileExtension(name)!, size_bytes: size, created_by: by, created_at: at })
const SAMPLE = [
  f(1, "Proof of submission.png", 412_000, ME, new Date().toISOString()),
  f(2, "RFQ 12-2026 submitted pack with all annexures, pricing schedule and signed declarations final version.pdf", 18_400_000, T, "2026-12-23T09:00:00Z"),
  f(3, "SBD 4 signed.pdf", 240_000, T, "2026-12-22T09:00:00Z"),
  f(4, "Pricing schedule.xlsx", 58_000, null, "2025-11-02T09:00:00Z")
]
const bid = {
  id: B, company_id: C, tender_ocid: "x", stage: "submitted", status: null, outcome: null, notes: null, next_action: null, next_action_due_at: null, checklist: [], checklist_initialized: true,
  submitted_at: "2026-12-23T09:30:00Z", submission_reference: "REF 88120", tender_snapshot: {}, acknowledged_closing_at: null, archived_at: null, version: 1, created_at: "2026-12-01T09:00:00Z", updated_at: "2026-12-01T09:00:00Z",
  source_available: true, briefing_attended_at: null, todo_total: 0, todo_open: 0, todo_next_due: null, todo_assignees: [], assignees: [],
  tender: { ocid: "x", tender_no: "RFQ 12/2026", title: "Supply and delivery of laptops", buyer_name: "Sample Municipality", closing_at: "2026-12-23T10:00:00Z", briefing_datetime: null, compulsory_briefing: false, detail_path: null, source_url: null }
} as unknown as WorkspaceEntry
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export default function Page() {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const q = new URLSearchParams(location.search)
    const real = window.fetch
    window.fetch = async (input, init) => {
      const url = String(input instanceof Request ? input.url : input)
      if (!url.includes("/api/workspace/files?")) return real(input, init)
      if (q.has("loading")) await wait(60_000)
      if (q.has("error")) return new Response("{}", { status: 500 })
      return Response.json({ files: q.has("empty") ? [] : SAMPLE })
    }
    let n = 100
    bidFileUploads(C, B, () => new BidFileUploads({
      request: async (file) => (await wait(300), file.name.startsWith("full") ? { ok: false, message: "Your workspace has used its 250 MB for files. Delete some you no longer need." } : { ok: true, url: "x", type: "x" }),
      put: async (_u, _t, _f, progress, signal) => {
        for (let i = 1; i <= 20; i++) { await wait(q.has("slow") ? 3000 : 60); if (signal.aborted) return false; progress(i / 20) }
        return true
      },
      add: async (id, name) => ({ ok: true, file: { ...f(n++, name, 120_000, ME, new Date().toISOString()), id } })
    }, (name, problem) => console.log("away", name, problem)))
    const blob = (name: string, type: string) => new File(["hello"], name, { type })
    const transfer = (files: File[]) => { const data = new DataTransfer(); files.forEach((file) => data.items.add(file)); return data }
    const act = async () => {
      setOpen(true)
      await wait(2000)
      const files = [blob("Tax clearance.pdf", "application/pdf"), blob("full pack.pdf", "application/pdf"), blob("virus.exe", ""), blob("CSD report.pdf", "application/pdf")]
      const kind = q.get("do")
      if (kind === "hover" || kind === "drop") window.dispatchEvent(new DragEvent("dragenter", { dataTransfer: transfer(files), bubbles: true, cancelable: true }))
      if (kind === "drop") { await wait(300); window.dispatchEvent(new DragEvent("drop", { dataTransfer: transfer(files), bubbles: true, cancelable: true })) }
      if (kind === "paste") window.dispatchEvent(new ClipboardEvent("paste", { clipboardData: transfer([blob("image.png", "image/png")]), bubbles: true, cancelable: true }))
      if (kind === "add") { const input = document.querySelector<HTMLInputElement>("input[type=file]")!; input.files = transfer(files).files; input.dispatchEvent(new Event("change", { bubbles: true })) }
    }
    void act()
  }, [])
  const noop = () => undefined
  return (
    <WorkspaceBoard statuses={DEFAULT_STATUSES} roster={{ members: [{ id: ME, name: "Mbali" }, { id: T, name: "Thandi Nkosi" }], failed: false, retry: noop, me: ME }} onStatuses={noop}>
      <button onClick={() => setOpen(true)}>Open bid</button>
      {open ? <BidPanel bid={bid} pending={false} now={Date.now()} onClose={() => setOpen(false)} onPatch={async () => ({ ok: true, bid: null })} onStage={noop} onOutcome={noop} onRecordSubmission={noop} onAssign={noop} onDelete={noop} /> : null}
    </WorkspaceBoard>
  )
}

"use client"

import dynamic from "next/dynamic"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { FORMS } from "./forms"

const FillInEditor = dynamic(async () => (typeof window === "undefined" ? () => null : (await import("@/components/fill-in/fill-in-editor")).FillInEditor), { ssr: false })

async function read(url: string) {
  const response = await fetch(`/api/document-preview?${new URLSearchParams({ url })}`)
  if (!response.ok) throw new Error(`Preview answered ${response.status}`)
  return new Uint8Array(await response.arrayBuffer())
}

type Row = { name: string; url: string; result: string }

export function ProofPage() {
  const [open, setOpen] = useState<{ name: string; load: () => Promise<Uint8Array> } | null>(null)
  const [rows, setRows] = useState<Row[]>(FORMS.map((form) => ({ ...form, result: "" })))
  const [kept, setKept] = useState<Uint8Array | null>(null)

  async function openLocked() {
    const engine = typeof window === "undefined" ? null : await import("@/lib/fill-in/engine")
    if (engine && kept) setOpen({ name: "Locked copy", load: () => engine.lockPdf(kept.slice()) })
  }

  async function check() {
    // The check keeps the engine out of the Worker's bundle.
    const engine = typeof window === "undefined" ? null : await import("@/lib/fill-in/engine")
    if (!engine) return
    const { pdfEngine, lockPdf } = engine
    for (const [index, form] of FORMS.entries()) {
      let result: string
      try {
        const started = performance.now()
        const bytes = await read(form.url)
        const fetched = performance.now()
        const file = await pdfEngine.open({ kind: "bytes", bytes: bytes.slice() })
        const { pages } = await file.pages.list()
        const opened = performance.now()
        const page = pages[0]
        const text = await file.page(page.ref).text.get().then((value) => JSON.stringify(value).length, () => -1)
        const wrote = await file
          .page(page.ref)
          .annotations.create({ subtype: "free-text", box: { x: 50, y: 50, width: 60, height: 12.2 }, contents: "Test", fontFamily: "helvetica", fontSize: 10, fontColor: "#000000", strokeWidth: 0 })
          .then(() => "writes", (error: Error & { code?: string }) => `refused ${error.code ?? error.message}`)
        const flat = wrote === "writes" ? await lockPdf(await file.download()).then((made) => `locks to ${(made.length / 1e6).toFixed(1)} MB`, (error: Error) => `lock failed ${error.message}`) : ""
        await file.close()
        result = `${pages.length} p, ${(bytes.length / 1e6).toFixed(1)} MB, fetch ${Math.round(fetched - started)} ms, open ${Math.round(opened - fetched)} ms, all ${Math.round(performance.now() - fetched)} ms, turn ${page.rotation}, text ${text}, ${wrote}, ${flat}`
      } catch (error) {
        result = `FAILED ${(error as Error & { code?: string }).code ?? ""} ${(error as Error).message}`
      }
      setRows((current) => current.map((row, at) => (at === index ? { ...row, result } : row)))
    }
  }

  return (
    <main className="flex flex-col gap-4 p-4">
      <h1 className="text-xl font-semibold">Fill in: test page</h1>
      <div className="flex flex-wrap items-center gap-3">
        <Button size="sm" onClick={() => void check()}>Check all forms</Button>
        <input
          type="file"
          accept="application/pdf"
          aria-label="Open a PDF"
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (file) setOpen({ name: file.name, load: async () => new Uint8Array(await file.arrayBuffer()) })
          }}
        />
        {kept ? <Button size="sm" variant="outline" onClick={() => setOpen({ name: "Saved copy", load: async () => kept.slice() })}>Open the saved copy</Button> : null}
        {kept ? <Button size="sm" variant="outline" onClick={() => void openLocked()}>Open the locked copy</Button> : null}
      </div>
      {open ? null : <Table>
        <TableHeader>
          <TableRow><TableHead>Form</TableHead><TableHead>Result</TableHead></TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.url}>
              <TableCell><Button size="sm" variant="link" onClick={() => setOpen({ name: row.name, load: () => read(row.url) })}>{row.name}</Button></TableCell>
              <TableCell className="whitespace-normal">{row.result}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>}
      {open ? (
        <FillInEditor
          key={open.name}
          load={open.load}
          title={open.name}
          downloadName={`${open.name} (filled).pdf`}
          signer="proof"
          back={{ href: "/fill-in-proof", label: "Tests" }}
          onSave={async (bytes) => {
            setKept(bytes.slice())
            setOpen(null)
            return true
          }}
        />
      ) : null}
    </main>
  )
}

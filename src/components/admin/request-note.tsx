"use client"

import { useState } from "react"

import { Panel } from "@/components/service-space/panel"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { saveServiceNote } from "@/lib/services/admin-actions"

/** What the team wants to remember. It never leaves admin. */
export function RequestNote({ requestId, note }: { requestId: string; note: string }) {
  const [text, setText] = useState(note)
  const [saved, setSaved] = useState(note)
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle")
  const [problem, setProblem] = useState<string | null>(null)
  const changed = text !== saved

  async function save() {
    const sending = text
    setState("saving")
    setProblem(null)
    const result = await saveServiceNote({ requestId, note: sending }).catch(() => ({ ok: false as const, message: "The note could not be saved. Please try again." }))
    if (result.ok) {
      setSaved(sending)
      setState("saved")
    } else {
      setProblem(result.message)
      setState("idle")
    }
  }

  return (
    <Panel title="Private note">
      <Textarea
        aria-label="Private note"
        placeholder="Only you see this"
        value={text}
        maxLength={4000}
        rows={3}
        onChange={(event) => {
          setText(event.target.value)
          setState("idle")
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey) && changed && state !== "saving") void save()
        }}
        className="max-h-64"
      />
      <div className="flex min-h-7 items-center gap-3">
        <Button type="button" size="sm" variant={changed ? "default" : "secondary"} disabled={!changed || state === "saving"} onClick={() => void save()}>
          {state === "saving" ? <Spinner data-icon="inline-start" /> : null}
          Save note
        </Button>
        <p role="status" className={problem ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
          {problem ?? (state === "saved" && !changed ? "Saved" : changed ? "Not saved yet" : "")}
        </p>
      </div>
    </Panel>
  )
}

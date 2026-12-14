"use client"

import { useRouter } from "next/navigation"
import { useTransition } from "react"

import { OptionSelect } from "@/components/option-select"
import { adminActionLabel } from "@/lib/admin/log-links"

/** Shows one kind of entry. The address holds the choice, so Back works. */
export function LogFilter({ action, actions, target }: { action: string | null; actions: string[]; target: string | null }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  return (
    <OptionSelect
      aria-label="Show"
      value={action ?? ""}
      disabled={pending}
      className="sm:w-64"
      onValueChange={(next) => {
        const params = new URLSearchParams()
        if (next) params.set("action", next)
        if (target) params.set("target", target)
        startTransition(() => router.push(`/admin/log${params.size ? `?${params}` : ""}`))
      }}
      options={[
        { value: "", label: target ? "Everything" : "Changes" },
        ...(target ? [] : [{ value: "all", label: "Changes and pages opened" }]),
        ...actions.map((value) => ({ value, label: adminActionLabel(value) })),
      ]}
    />
  )
}

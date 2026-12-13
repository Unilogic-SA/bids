"use client"

import { useRouter } from "next/navigation"
import { useTransition } from "react"

import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { adminActionLabel } from "@/lib/admin/log-links"

/** Shows one kind of entry. The address holds the choice, so Back works. */
export function LogFilter({ action, actions, target }: { action: string | null; actions: string[]; target: string | null }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  return (
    <NativeSelect
      aria-label="Show"
      value={action ?? ""}
      disabled={pending}
      className="w-full sm:w-64"
      onChange={(event) => {
        const params = new URLSearchParams()
        if (event.target.value) params.set("action", event.target.value)
        if (target) params.set("target", target)
        startTransition(() => router.push(`/admin/log${params.size ? `?${params}` : ""}`))
      }}
    >
      <NativeSelectOption value="">{target ? "Everything" : "Changes"}</NativeSelectOption>
      {target ? null : <NativeSelectOption value="all">Changes and pages opened</NativeSelectOption>}
      {actions.map((value) => (
        <NativeSelectOption key={value} value={value}>
          {adminActionLabel(value)}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  )
}

"use client"

import { useSyncExternalStore } from "react"

import { Kbd } from "@/components/ui/kbd"

const apple = () => /Mac|iPhone|iPad/.test(navigator.platform)
const never = () => () => undefined

/** A keyboard shortcut as this computer names it: "⌘ K" on a Mac, "Ctrl K" elsewhere. */
export function Shortcut({ letter }: { letter: string }) {
  // Windows first: it is what most visitors use, and what the server sends.
  const mac = useSyncExternalStore(never, apple, () => false)
  return <Kbd>{`${mac ? "⌘" : "Ctrl"} ${letter}`}</Kbd>
}

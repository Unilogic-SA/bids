"use client"

import { useRouter } from "next/navigation"
import { useEffect, useRef } from "react"

import { onReturn } from "@/lib/on-return"
import { useWaitingRequests } from "./updates"

/** Redraws a list of requests when the number waiting changes, and on coming back to the tab. */
export function KeepRequestsCurrent({ waiting }: { waiting: number }) {
  const router = useRouter()
  const latest = useWaitingRequests()
  const shown = useRef(waiting)
  const checked = useRef(false)
  useEffect(() => {
    shown.current = waiting
  }, [waiting])
  useEffect(() => {
    // The count starts at zero until the first check comes back.
    if (!checked.current && latest === 0) return
    checked.current = true
    if (latest !== shown.current) router.refresh()
  }, [latest, router])
  useEffect(() => onReturn(() => router.refresh()), [router])
  return null
}

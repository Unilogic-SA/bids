"use client"

import { useEffect, useRef } from "react"
import type { QuoteClient, QuoteProfile } from "@/lib/quotes/types"

/**
 * Quote settings are edited in the settings dialog, over whichever quote page
 * is open. These events let that page pick up the saved values without a reload.
 */
type Events = {
  "openbids:quote-profile-saved": { companyId: string; profile: QuoteProfile }
  "openbids:quote-clients-changed": { companyId: string; clients: QuoteClient[] }
}

export function emitQuoteSettings<K extends keyof Events>(name: K, detail: Events[K]) {
  window.dispatchEvent(new CustomEvent(name, { detail }))
}

export function useQuoteSettingsEvent<K extends keyof Events>(name: K, companyId: string, handler: (detail: Events[K]) => void) {
  const latest = useRef(handler)
  useEffect(() => {
    latest.current = handler
  })
  useEffect(() => {
    const listener = (event: Event) => {
      const detail = (event as CustomEvent<Events[K]>).detail
      if (detail?.companyId === companyId) latest.current(detail)
    }
    window.addEventListener(name, listener)
    return () => window.removeEventListener(name, listener)
  }, [name, companyId])
}

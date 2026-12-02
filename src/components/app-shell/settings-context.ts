"use client"

import { createContext, useContext } from "react"

export type SettingsTab = "workspace" | "account"
export const SettingsContext = createContext<(tab: SettingsTab, opener: HTMLElement | null) => void>(() => {})

/** Opens the account and workspace settings dialog from anywhere in the app shell. */
export function useOpenSettings() {
  return useContext(SettingsContext)
}

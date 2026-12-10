"use client"

import { createContext, useContext } from "react"

/** The groups in the settings dialog, in the order its sidebar lists them. */
export const SETTINGS_SECTIONS = ["profile", "appearance", "workspace", "team", "notifications", "quotes", "clients"] as const
export type SettingsTab = (typeof SETTINGS_SECTIONS)[number]
export const isSettingsTab = (value: unknown): value is SettingsTab =>
  typeof value === "string" && (SETTINGS_SECTIONS as readonly string[]).includes(value)

export const SettingsContext = createContext<(tab: SettingsTab, opener: HTMLElement | null) => void>(() => {})

/** Opens the settings dialog at a group from anywhere in the app shell. */
export function useOpenSettings() {
  return useContext(SettingsContext)
}

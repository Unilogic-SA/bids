"use client"

import { useSyncExternalStore } from "react"

/**
 * What the shell last showed in this browser: the workspace name and role,
 * whether quotes are on, the person's name and their photo URL. While the account reloads after
 * a full page load, the sidebar and top bar render from this instead of
 * skeletons, so moving between pages never flashes. Cleared on sign-out, like
 * the shell hint beside it.
 */
export type ShellMemory = { workspace: string; owner: boolean; quotes: boolean; name: string; avatar: string | null }

const KEY = "openbids:shell-memory"
let cachedRaw: string | null = null
let cachedValue: ShellMemory | null = null

function read(): ShellMemory | null {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(KEY)
  } catch {
    return null
  }
  if (raw === cachedRaw) return cachedValue
  cachedRaw = raw
  try {
    const value = raw ? (JSON.parse(raw) as Partial<ShellMemory>) : null
    cachedValue =
      value && typeof value.workspace === "string" && typeof value.name === "string"
        ? { workspace: value.workspace, owner: Boolean(value.owner), quotes: Boolean(value.quotes), name: value.name, avatar: typeof value.avatar === "string" ? value.avatar : null }
        : null
  } catch {
    cachedValue = null
  }
  return cachedValue
}

export function rememberShell(value: ShellMemory | null) {
  try {
    if (value) localStorage.setItem(KEY, JSON.stringify(value))
    else localStorage.removeItem(KEY)
  } catch {
    /* Storage can be unavailable; the shell then shows skeletons while loading. */
  }
}

const noSubscription = () => () => {}

/** The remembered shell, read after hydration (null on the server). */
export function useShellMemory() {
  return useSyncExternalStore(noSubscription, read, () => null)
}

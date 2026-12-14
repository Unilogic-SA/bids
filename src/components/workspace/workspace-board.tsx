"use client"
import dynamic from "next/dynamic"
import { createContext, useContext, useMemo, useState, type ReactNode } from "react"

import type { StatusKind, StatusList, WorkspaceStatuses } from "@/lib/workspace/statuses"
import type { TodoMember } from "@/lib/workspace/todos"

const StatusEditor = dynamic(() => import("./status-editor").then((module) => module.StatusEditor), { ssr: false })

/** People in the workspace: null while they load, and `failed` when they couldn't be read. */
export type Roster = { members: TodoMember[] | null; failed: boolean; retry: () => void; me: string | null }
type Board = { statuses: WorkspaceStatuses; editStatuses: (kind: StatusKind) => void; roster: Roster }

const BoardContext = createContext<Board | null>(null)
/** The workspace's statuses and people, for everything on the Bids page. */
export function useBoard() {
  const board = useContext(BoardContext)
  if (!board) throw new Error("Workspace board missing")
  return board
}

export function WorkspaceBoard({
  statuses,
  roster,
  onStatuses,
  children
}: {
  statuses: WorkspaceStatuses
  roster: Roster
  /** A list was saved, or someone else's newer one was read. */
  onStatuses: (kind: StatusKind, list: StatusList) => void
  children: ReactNode
}) {
  const [editing, setEditing] = useState<StatusKind | null>(null)
  const value = useMemo(() => ({ statuses, roster, editStatuses: setEditing }), [statuses, roster])
  return (
    <BoardContext.Provider value={value}>
      {children}
      {editing ? <StatusEditor key={editing} kind={editing} list={statuses[editing]} onClose={() => setEditing(null)} onSaved={(list) => onStatuses(editing, list)} /> : null}
    </BoardContext.Provider>
  )
}

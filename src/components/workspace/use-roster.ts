"use client"
import { useCallback, useEffect, useMemo, useState } from "react"
import { useAccount } from "@/components/account/account-provider"
import { onReturn } from "@/lib/on-return"
import { readAgain } from "@/lib/read-again"
import { loadWorkspaceMembers } from "@/lib/workspace/invitation-actions"
import type { TodoMember } from "@/lib/workspace/todos"
import type { Roster } from "./workspace-board"
import { useWorkspace } from "./workspace-provider"

/** People who can be given a bid or a to-do, read again when `refresh` changes and on coming back. */
export function useRoster(refresh: number): Roster {
  const { account } = useAccount()
  const workspace = useWorkspace()
  const { identity, revision } = workspace
  const [team, setTeam] = useState<{ company: string; members: TodoMember[] } | null>(null)
  // The workspace whose roster couldn't be read, so pickers can say so instead of waiting.
  const [teamFailed, setTeamFailed] = useState<string | null>(null)
  // Bumped by the person picker's Try again.
  const [teamAttempt, setTeamAttempt] = useState(0)
  useEffect(() => {
    const company = workspace.companyId
    if (!identity || !company) return
    let live = true
    let latest = 0
    // A failed read keeps the last roster, and the next focus or refresh tries again.
    const load = () => {
      const request = ++latest
      void readAgain(() => loadWorkspaceMembers(company))
        .catch(() => null)
        .then((value) => {
          if (!live || request !== latest) return
          if (!value) return setTeamFailed(company)
          setTeamFailed(null)
          setTeam({
            company,
            members: value.members.map((member) => ({
              id: member.userId,
              name: member.displayName?.trim() || member.email || "Workspace member",
              avatarUrl: member.avatarUrl ?? null
            }))
          })
        })
    }
    load()
    const stop = onReturn(load)
    return () => {
      live = false
      stop()
    }
  }, [identity, workspace.companyId, revision, refresh, teamAttempt])
  const retry = useCallback(() => setTeamAttempt((value) => value + 1), [])
  const members = team && team.company === workspace.companyId ? team.members : null
  const failed = !members && teamFailed !== null && teamFailed === workspace.companyId
  const me = account.status === "signed-in" ? account.user.id : null
  return useMemo(() => ({ members, failed, retry, me }), [members, failed, retry, me])
}

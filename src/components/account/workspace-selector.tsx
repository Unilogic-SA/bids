"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { switchCustomerWorkspace } from "@/lib/auth/settings-actions";
import { useWorkspace } from "@/components/workspace/workspace-provider";
import { useAccount } from "./account-provider";
/** Switches the active workspace after any unsaved bid work is settled. */
export function useWorkspaceSwitch(onSwitched?: (id: string) => void) {
  const { account, refreshAccount } = useAccount();
  const workspace = useWorkspace();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const current = account.status === "signed-in" ? account.workspace.id : null;
  function switchTo(id: string) {
    if (!current || id === current) return;
    setError("");
    startTransition(async () => {
      if (!(await workspace.prepareToLeave())) {
        setError(
          "A to-do could not be saved. Review your to-dos before switching workspace.",
        );
        return;
      }
      try {
        const result = await switchCustomerWorkspace(id);
        if (!result.ok) {
          setError(result.message);
          return;
        }
        // An open bid belongs to the workspace being left.
        const path = window.location.pathname;
        if (path === "/workspace" || path === "/workspace/calendar")
          router.replace(path, { scroll: true });
        refreshAccount();
        router.refresh();
        onSwitched?.(id);
      } catch {
        setError("Workspace could not be switched. Try again.");
      } finally {
        workspace.releaseSwitch();
      }
    });
  }
  return { switchTo, pending, error };
}

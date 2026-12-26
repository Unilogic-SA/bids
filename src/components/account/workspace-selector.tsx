"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { switchCustomerWorkspace } from "@/lib/auth/settings-actions";
import { useWorkspace } from "@/components/workspace/workspace-provider";
import { useAccount } from "./account-provider";
/** Switches the active workspace after any unsaved bid work is settled. */
export function useWorkspaceSwitch(onSwitched?: (id: string) => void) {
  const { account, refreshAccount } = useAccount();
  const workspace = useWorkspace();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const current = account.status === "signed-in" ? account.workspace.id : null;
  function switchTo(id: string) {
    if (!current || id === current) return;
    startTransition(async () => {
      if (!(await workspace.prepareToLeave())) {
        toast.error(
          "A to-do could not be saved. Review your to-dos before switching workspace.",
        );
        return;
      }
      try {
        const result = await switchCustomerWorkspace(id);
        if (!result.ok) {
          toast.error(result.message);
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
        toast.error("Workspace could not be switched. Try again.");
      } finally {
        workspace.releaseSwitch();
      }
    });
  }
  return { switchTo, pending };
}

"use client";
import { Button } from "@/components/ui/button";
import {
  changeInvitationAccount,
} from "@/lib/workspace/invitation-actions";
import { useAccountAction } from "@/lib/auth/use-account-action";

export const unansweredInvitation = (message: string) => ({ ok: false, message });

export function InvitationChangeAccount({ id }: { id: string }) {
  const [state, action, pending] = useAccountAction(changeInvitationAccount, {
    ok: false,
    message: "",
  }, unansweredInvitation);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="invitationId" value={id} />
      {state.message ? (
        <p role="alert" className="text-sm text-destructive">
          {state.message}
        </p>
      ) : null}
      <Button disabled={pending} type="submit" variant="outline" className="w-full">
        {pending ? "Signing out…" : "Change account"}
      </Button>
    </form>
  );
}

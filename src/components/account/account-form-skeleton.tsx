import { AuthShell } from "@/components/account/auth-shell"
import { Skeleton } from "@/components/ui/skeleton"

// Sits in the same shell as the real forms and follows their rows, so the form
// appears in place. `short` is password recovery: no Google button or separator.
export function AccountFormSkeleton({ fields = 2, short = false }: { fields?: number; short?: boolean }) {
  return <AuthShell>
    <span className="sr-only" role="status">Loading account form…</span>
    <div className="flex flex-col gap-6" aria-hidden="true">
      <div className="flex flex-col items-center gap-2 py-0.5">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-4 w-60" />
      </div>
      {short ? null : <>
        <Skeleton className="h-(--control) w-full" />
        <Skeleton className="mx-auto h-4 w-24" />
      </>}
      {Array.from({ length: fields }, (_, index) => <div key={index} className="flex flex-col gap-3">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-(--control) w-full" />
      </div>)}
      <Skeleton className="h-(--control) w-full" />
      <Skeleton className="mx-auto h-5 w-52" />
      <Skeleton className="mx-auto h-6 w-36" />
    </div>
  </AuthShell>
}

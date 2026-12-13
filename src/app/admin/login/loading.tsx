import { AuthShell } from "@/components/account/auth-shell"
import { Skeleton } from "@/components/ui/skeleton"

export default function Loading() {
  return (
    <AuthShell terms={false}>
      <span className="sr-only" role="status">
        Loading…
      </span>
      <div className="flex flex-col gap-6" aria-hidden="true">
        <div className="flex flex-col items-center gap-2 py-0.5">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-4 w-56" />
        </div>
        {[0, 1].map((field) => (
          <div key={field} className="flex flex-col gap-3">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-10 w-full" />
          </div>
        ))}
        <Skeleton className="h-10 w-full" />
      </div>
    </AuthShell>
  )
}

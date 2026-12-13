import { Spinner } from "@/components/ui/spinner"

// Shows only until the session is checked and the admin frame can draw itself.
export default function Loading() {
  return (
    <div className="flex min-h-svh items-center justify-center text-muted-foreground">
      <Spinner className="size-5" />
    </div>
  )
}

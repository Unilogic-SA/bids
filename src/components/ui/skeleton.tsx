import { cn } from "cn"

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("animate-pulse rounded-lg bg-gray-200 dark:bg-neutral-700", className)}
      {...props}
    />
  )
}

export { Skeleton }

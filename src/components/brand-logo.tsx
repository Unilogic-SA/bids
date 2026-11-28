import Link from "next/link"

import { cn } from "@/lib/utils"

// The briefcase mark from src/app/icon.svg, drawn in theme tokens so it follows
// the primary colour in light and dark themes.
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={cn("size-6 shrink-0", className)}>
      <rect width="64" height="64" rx="14" className="fill-primary" />
      <path
        d="M14 25h36a4 4 0 0 1 4 4v19a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4V29a4 4 0 0 1 4-4Z"
        className="fill-primary-foreground"
      />
      <path
        d="M23 25v-5a5 5 0 0 1 5-5h8a5 5 0 0 1 5 5v5h-6v-4a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v4Z"
        className="fill-primary-foreground/80"
      />
      <path d="M10 33h44v6H10z" className="fill-primary/25" />
      <path d="M28 33h8v7h-8z" className="fill-primary" />
    </svg>
  )
}

export function BrandLogo({
  className,
  onClick,
}: {
  className?: string
  onClick?: () => void
}) {
  return (
    <Link
      href="/"
      aria-label="OpenBids home"
      onClick={onClick}
      className={cn(
        "inline-flex shrink-0 items-center gap-2 rounded-md text-sm font-semibold tracking-tight text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
        className
      )}
    >
      <BrandMark />
      OpenBids
    </Link>
  )
}

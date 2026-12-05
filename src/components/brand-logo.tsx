import Link from "next/link"

import { cn } from "@/lib/utils"

// The OpenBids mark from src/app/icon.svg. The brand blue is too dark to read on
// the dark theme background, so it lightens there, as the favicon does.
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={cn("size-6 shrink-0", className)}>
      <path
        className="fill-[#0000e7] dark:fill-[#5c5cff]"
        d="M33.90 53.14C33.90 47.72 33.90 43.27 33.91 43.27C33.92 43.27 34.02 43.45 34.14 43.66C34.44 44.21 34.55 44.39 39.49 52.91C41.25 55.93 43.66 60.11 43.78 60.33C43.83 60.42 43.89 60.50 43.93 60.50C43.99 60.50 49.29 57.33 49.46 57.20C49.52 57.14 49.50 57.06 49.37 56.86C49.28 56.71 48.65 55.66 47.96 54.51C47.28 53.37 46.31 51.74 45.79 50.90C42.54 45.55 38.53 38.89 38.31 38.45C37.19 36.23 38.07 33.95 40.20 33.57C41.59 33.32 42.93 34.06 46.20 36.89C49.35 39.62 51.39 40.85 53.70 41.43C54.77 41.70 56.67 41.71 57.67 41.47C60.36 40.80 62.49 38.76 63.41 36.01C64.16 33.73 64.21 30.72 63.52 28.53C62.63 25.68 60.45 23.51 57.76 22.79C56.82 22.55 55 22.51 54.02 22.72C51.61 23.23 49.50 24.47 46.15 27.35C43.06 29.99 42.04 30.60 40.68 30.61C40 30.61 39.92 30.60 39.46 30.37C37.81 29.56 37.38 27.91 38.31 25.93C38.64 25.23 38.71 25.10 40.98 21.16C41.87 19.62 43.31 17.11 44.19 15.58C45.06 14.06 46.29 11.92 46.91 10.84C49.16 6.93 49.35 6.57 49.19 6.57C49.16 6.57 47.96 5.90 46.53 5.08L43.93 3.59L43.69 4.00C43.39 4.50 43.32 4.63 41.01 8.61C40 10.36 38.94 12.18 38.66 12.66C37.89 13.97 36.69 16.05 35.27 18.54C34.57 19.76 33.97 20.78 33.94 20.81C33.92 20.84 33.90 16.39 33.90 10.92L33.90 0.99L30.81 0.97L27.73 0.95L27.71 10.61L27.69 20.27L26.68 18.51C26.12 17.54 25.25 16.04 24.75 15.18C23.96 13.81 23.22 12.55 19.92 6.90C19.57 6.29 18.99 5.30 18.63 4.69L17.98 3.58L17.29 3.98C16.91 4.20 15.72 4.88 14.65 5.49C13.58 6.10 12.70 6.64 12.70 6.68C12.70 6.77 12.61 6.61 16.78 13.90C21.43 22.03 22.02 23.08 22.08 23.23C22.11 23.32 21.96 23.26 21.55 23.02C21.24 22.83 19.04 21.54 16.68 20.14C14.31 18.75 11.12 16.87 9.60 15.97C6.18 13.94 6.36 14.05 6.32 14.09C6.24 14.17 3.13 19.43 3.15 19.44C3.16 19.46 3.91 19.90 4.82 20.43C5.72 20.97 7.30 21.90 8.32 22.51C12.29 24.88 16 27.08 17.22 27.80C17.92 28.22 18.55 28.60 18.61 28.65C18.70 28.74 17.26 28.75 9.36 28.75L-0 28.75L0.02 31.98L0.04 35.21L9.40 35.21C17.30 35.20 18.75 35.22 18.63 35.30C18.56 35.36 17.86 35.78 17.08 36.25C16.29 36.71 14.04 38.05 12.08 39.23C8.92 41.11 6.99 42.25 4 44.02C3.52 44.30 3.14 44.55 3.14 44.57C3.14 44.61 6.09 49.69 6.22 49.87C6.31 49.99 6.36 49.98 6.97 49.61C7.33 49.39 9.09 48.35 10.87 47.29C12.66 46.23 14.91 44.90 15.87 44.33C20.03 41.87 21.99 40.72 22.01 40.74C22.03 40.76 20.70 43.15 16.09 51.30C13.68 55.56 12.69 57.40 12.75 57.49C12.81 57.59 14.41 58.53 16.81 59.87C17.46 60.23 17.99 60.49 18.02 60.45C18.05 60.42 18.74 59.22 19.54 57.80C20.34 56.37 21.69 53.99 22.53 52.51C23.37 51.02 24.51 49 25.06 48.02C26.29 45.85 27 44.59 27.41 43.86L27.73 43.31L27.73 53.18L27.73 63.05L30.81 63.03L33.90 63.01L33.90 53.14Z"
      />
    </svg>
  )
}

// The footer's logo carries a small moment of delight: on hover or keyboard
// focus the mark makes one turn with a soft overshoot while a band of brand
// blue sweeps through the wordmark. CSS only, and off under reduced motion.
const ANIMATED_MARK =
  "motion-safe:transition-transform motion-safe:duration-700 motion-safe:ease-[cubic-bezier(0.34,1.4,0.64,1)] motion-safe:group-hover/brand:rotate-[360deg] motion-safe:group-focus-visible/brand:rotate-[360deg]"
const ANIMATED_WORDMARK =
  "bg-[linear-gradient(100deg,var(--color-foreground)_40%,#0000e7_50%,var(--color-foreground)_60%)] dark:bg-[linear-gradient(100deg,var(--color-foreground)_40%,#5c5cff_50%,var(--color-foreground)_60%)] bg-size-[250%_100%] bg-position-[100%_0] bg-clip-text text-transparent forced-colors:bg-none forced-colors:text-[CanvasText] motion-safe:transition-[background-position] motion-safe:duration-900 motion-safe:ease-out motion-safe:group-hover/brand:bg-position-[0%_0] motion-safe:group-focus-visible/brand:bg-position-[0%_0]"

export function BrandLogo({
  className,
  onClick,
  animated = false,
}: {
  className?: string
  onClick?: () => void
  animated?: boolean
}) {
  return (
    <Link
      href="/"
      aria-label="OpenBids home"
      onClick={onClick}
      className={cn(
        "group/brand inline-flex shrink-0 items-center gap-2 rounded-md text-sm font-semibold tracking-tight text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
        className
      )}
    >
      <BrandMark className={animated ? ANIMATED_MARK : undefined} />
      <span className={animated ? ANIMATED_WORDMARK : undefined}>OpenBids</span>
    </Link>
  )
}

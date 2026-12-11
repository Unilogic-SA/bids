"use client"
import type { ComponentProps } from "react"

import { Input } from "@/components/ui/input"
import { formatQuoteDate } from "@/lib/quotes/presentation"
import { cn } from "@/lib/utils"

/**
 * A native date field that reads "12 Dec 2026" whatever the browser's
 * language. The picker and keyboard entry are the browser's own; the
 * formatted value sits over the field until it has focus.
 */
export function DateInput({
  value,
  placeholder = "",
  onValueChange,
  className,
  ...props
}: Omit<ComponentProps<typeof Input>, "type" | "value" | "onChange" | "defaultValue"> & {
  value: string
  placeholder?: string
  onValueChange: (value: string) => void
}) {
  return (
    <div className={cn("relative", className)}>
      <Input
        {...props}
        type="date"
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        className="peer text-transparent focus:text-foreground"
      />
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-sm peer-focus:hidden md:text-xs",
          !value && "text-muted-foreground",
        )}
      >
        {value ? formatQuoteDate(value) : placeholder}
      </span>
    </div>
  )
}

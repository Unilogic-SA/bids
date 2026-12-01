"use client"
import { useState } from "react"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

/**
 * A text input for amounts, percentages and quantities. It keeps what the
 * person typed while focused, commits every valid value immediately (so the
 * totals move as they type) and shows the formatted value once they leave.
 */
export function NumberInput({
  value,
  format,
  parse,
  onCommit,
  prefix,
  suffix,
  className,
  inputClassName,
  ...props
}: {
  value: number | null
  format: (value: number | null) => string
  parse: (text: string) => number | null
  onCommit: (value: number) => void
  prefix?: string
  suffix?: string
  inputClassName?: string
} & Omit<React.ComponentProps<"input">, "value" | "onChange" | "prefix">) {
  const [editing, setEditing] = useState<string | null>(null)
  const invalid = editing !== null && editing.trim() !== "" && parse(editing) === null
  return (
    <div className={cn("relative flex items-center", className)}>
      {prefix ? <span className="pointer-events-none absolute left-2 text-xs text-muted-foreground">{prefix}</span> : null}
      <Input
        {...props}
        inputMode="decimal"
        autoComplete="off"
        aria-invalid={invalid || undefined}
        value={editing ?? format(value)}
        onFocus={(event) => {
          setEditing(format(value))
          props.onFocus?.(event)
          event.currentTarget.select()
        }}
        onChange={(event) => {
          setEditing(event.target.value)
          const parsed = parse(event.target.value)
          if (parsed !== null) onCommit(parsed)
        }}
        onBlur={(event) => {
          setEditing(null)
          props.onBlur?.(event)
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur()
          props.onKeyDown?.(event)
        }}
        className={cn("h-9 text-right tabular-nums sm:h-8", prefix && "pl-6", suffix && "pr-6", inputClassName)}
      />
      {suffix ? <span className="pointer-events-none absolute right-2 text-xs text-muted-foreground">{suffix}</span> : null}
    </div>
  )
}

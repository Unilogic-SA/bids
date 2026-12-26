"use client"

import { useState, type ComponentProps } from "react"

import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"

/** Radix keeps "" for "nothing chosen", so a real "All" or "None" choice needs its own value. */
const EMPTY = "__empty"

export type SelectOption = { value: string; label: string }

/**
 * A dropdown made from a list of choices, where "" is a normal choice ("All
 * provinces"). Give it a `name` to send the choice with a plain form.
 */
export function OptionSelect({
  options,
  value,
  defaultValue = "",
  onValueChange,
  name,
  disabled,
  className,
  ...trigger
}: {
  options: readonly SelectOption[]
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
} & Omit<ComponentProps<typeof SelectTrigger>, "value" | "defaultValue" | "children" | "size">) {
  const [picked, setPicked] = useState(defaultValue)
  const current = value ?? picked
  const label = options.find((option) => option.value === current)?.label
  return (
    <>
      {name ? <input type="hidden" name={name} value={current} /> : null}
      <Select
        value={current || EMPTY}
        disabled={disabled}
        onValueChange={(next) => {
          const choice = next === EMPTY ? "" : next
          setPicked(choice)
          onValueChange?.(choice)
        }}
      >
        <SelectTrigger {...trigger} className={cn("w-full min-w-0 cursor-pointer text-base md:text-sm", className)}>
          {/* Spelled out, so the label is there before the page has loaded its script. */}
          <SelectValue>
            <span className="truncate">{label}</span>
          </SelectValue>
        </SelectTrigger>
        <SelectContent className="max-h-[min(20rem,var(--radix-select-content-available-height))] max-w-(--radix-select-trigger-width)">
          <SelectGroup>
            {options.map((option) => (
              <SelectItem key={option.value} value={option.value || EMPTY} className="min-h-8 pointer-coarse:min-h-10">
                {option.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </>
  )
}

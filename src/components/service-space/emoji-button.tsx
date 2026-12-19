"use client"

import { lazy, Suspense, useState } from "react"
import { IconMoodSmile } from "@tabler/icons-react"

import { InputGroupButton } from "@/components/ui/input-group"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Spinner } from "@/components/ui/spinner"

const load = () => import("./emoji-picker")
const EmojiList = lazy(load)

/**
 * A small button by the message box that opens an emoji list. Phones already have
 * emoji on their keyboard, so it only shows where there's a mouse or trackpad.
 */
export function EmojiButton({ onPick }: { onPick: (emoji: string) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <InputGroupButton
          size="icon-sm"
          aria-label="Add an emoji"
          // Starts loading the list before the click lands.
          onPointerEnter={() => void load()}
          onFocus={() => void load()}
          className="size-9 rounded-xl pointer-coarse:hidden"
        >
          <IconMoodSmile />
        </InputGroupButton>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="start"
        className="w-auto p-0"
        // The message box keeps the cursor where the emoji goes.
        onCloseAutoFocus={(event) => event.preventDefault()}
      >
        {open ? (
          <Suspense
            fallback={
              <div className="flex h-80 w-[18.5rem] items-center justify-center text-muted-foreground">
                <Spinner />
              </div>
            }
          >
            <EmojiList
              onPick={(emoji) => {
                onPick(emoji)
                setOpen(false)
              }}
            />
          </Suspense>
        ) : null}
      </PopoverContent>
    </Popover>
  )
}

"use client"

import { EmojiPicker } from "frimousse"

import { Spinner } from "@/components/ui/spinner"

/**
 * The emoji list itself, loaded only when someone opens it. Frimousse draws no
 * styles of its own and reads its emoji data once from a public CDN, then keeps it
 * in the browser.
 */
export default function EmojiList({ onPick }: { onPick: (emoji: string) => void }) {
  return (
    <EmojiPicker.Root columns={8} onEmojiSelect={({ emoji }) => onPick(emoji)} className="isolate flex h-80 w-[18.5rem] flex-col">
      <EmojiPicker.Search
        aria-label="Search emoji"
        placeholder="Search"
        className="mx-2 mt-2 h-8 rounded-md border border-input bg-transparent px-2.5 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
      />
      <EmojiPicker.Viewport className="relative flex-1 outline-hidden">
        <EmojiPicker.Loading className="absolute inset-0 flex items-center justify-center text-muted-foreground">
          <Spinner />
        </EmojiPicker.Loading>
        <EmojiPicker.Empty className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">No emoji found</EmojiPicker.Empty>
        <EmojiPicker.List
          className="pb-1.5 select-none"
          components={{
            CategoryHeader: ({ category, ...props }) => (
              <div {...props} className="bg-popover px-3 pt-3 pb-1.5 text-xs font-medium text-muted-foreground">
                {category.label}
              </div>
            ),
            Row: ({ children, ...props }) => (
              <div {...props} className="scroll-my-1.5 px-1.5">
                {children}
              </div>
            ),
            Emoji: ({ emoji, ...props }) => (
              <button {...props} className="flex size-8.5 items-center justify-center rounded-md text-xl data-[active]:bg-accent">
                {emoji.emoji}
              </button>
            ),
          }}
        />
      </EmojiPicker.Viewport>
    </EmojiPicker.Root>
  )
}

"use client"

import { IconMessage2Bolt } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { quickReplies } from "@/lib/services/quick-replies"

/** Puts a ready-made message in the box to check and send. */
export function QuickReplies({ slug, onPick }: { slug: string; onPick: (text: string) => void }) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" size="sm">
          <IconMessage2Bolt data-icon="inline-start" />
          Quick reply
        </Button>
      </DropdownMenuTrigger>
      {/* Focus stays in the message box the text went into. */}
      <DropdownMenuContent side="top" align="start" collisionPadding={16} className="w-72" onCloseAutoFocus={(event) => event.preventDefault()}>
        <DropdownMenuGroup>
          <DropdownMenuLabel>Adds to your message. You can change it first.</DropdownMenuLabel>
          {quickReplies(slug).map((reply) => (
            <DropdownMenuItem key={reply.label} className="min-h-9 pointer-coarse:min-h-11" onSelect={() => onPick(reply.text)}>
              {reply.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

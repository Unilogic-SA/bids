"use client"

import { useEffect, useRef, useState } from "react"
import {
  IconBrandFacebook,
  IconBrandLinkedin,
  IconBrandWhatsapp,
  IconBrandX,
  IconCheck,
  IconLink,
  IconMail,
  IconShare,
} from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Separator } from "@/components/ui/separator"

// A floating bar at the foot of the article: copy the link or share it to a
// network. No counts, likes or comments; OpenBids has no data for those.
export function GuideShareBar({ title, url }: { title: string; url: string }) {
  const [copied, setCopied] = useState(false)
  const resetTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(resetTimer.current), [])

  const encodedUrl = encodeURIComponent(url)
  const encodedTitle = encodeURIComponent(title)
  const targets = [
    {
      label: "LinkedIn",
      icon: IconBrandLinkedin,
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
    },
    {
      label: "WhatsApp",
      icon: IconBrandWhatsapp,
      href: `https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}`,
    },
    {
      label: "X",
      icon: IconBrandX,
      href: `https://x.com/intent/post?url=${encodedUrl}&text=${encodedTitle}`,
    },
    {
      label: "Facebook",
      icon: IconBrandFacebook,
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
    },
  ]

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      clearTimeout(resetTimer.current)
      resetTimer.current = setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard access can be refused; the address bar still has the link.
      setCopied(false)
    }
  }

  return (
    <div className="pointer-events-none sticky bottom-6 z-10 mt-10 flex justify-center print:hidden">
      <div className="pointer-events-auto flex items-center gap-1 rounded-full border bg-background/95 p-1 shadow-md backdrop-blur supports-backdrop-filter:bg-background/80">
        <Button variant="ghost" size="lg" className="rounded-full px-3" onClick={copyLink}>
          {copied ? <IconCheck data-icon="inline-start" /> : <IconLink data-icon="inline-start" />}
          <span aria-live="polite">{copied ? "Link copied" : "Copy link"}</span>
        </Button>
        <Separator orientation="vertical" className="h-4! self-center" />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="lg" className="rounded-full px-3">
              <IconShare data-icon="inline-start" />
              Share
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="center" className="w-44">
            {targets.map(({ label, icon: TargetIcon, href }) => (
              <DropdownMenuItem key={label} asChild>
                <a href={href} target="_blank" rel="noopener noreferrer">
                  <TargetIcon aria-hidden="true" />
                  {label}
                </a>
              </DropdownMenuItem>
            ))}
            <DropdownMenuItem asChild>
              <a href={`mailto:?subject=${encodedTitle}&body=${encodedUrl}`}>
                <IconMail aria-hidden="true" />
                Email
              </a>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  )
}

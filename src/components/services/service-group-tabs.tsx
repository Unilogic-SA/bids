"use client"

import { useEffect, useState } from "react"

import { cn } from "@/lib/utils"

type Group = { id: string; name: string }

/**
 * Jump links to each group that stay under the header while the page scrolls.
 * The group in view is marked as a soft pill.
 */
export function ServiceGroupTabs({ groups }: { groups: Group[] }) {
  const [active, setActive] = useState(groups[0]?.id)

  useEffect(() => {
    const sections = groups.flatMap(({ id }) => document.getElementById(id) ?? [])
    if (!sections.length || typeof IntersectionObserver === "undefined") return
    const visible = new Map<string, boolean>()
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) visible.set(entry.target.id, entry.isIntersecting)
        const first = groups.find(({ id }) => visible.get(id))
        if (first) setActive(first.id)
      },
      // A group counts as current once it reaches the band just below the tabs.
      { rootMargin: "-112px 0px -55% 0px" }
    )
    for (const section of sections) observer.observe(section)
    return () => observer.disconnect()
  }, [groups])

  return (
    <nav
      aria-label="Service groups"
      className="sticky top-12 z-20 -mx-4 border-b bg-background/90 px-4 py-2 backdrop-blur supports-backdrop-filter:bg-background/75 md:-mx-6 md:px-6 [html[data-shell=app]_&]:top-14 md:[html[data-shell=app]_&]:top-12"
    >
      <ul className="flex gap-1 overflow-x-auto [scrollbar-width:none] md:justify-center">
        {groups.map((group) => (
          <li key={group.id} className="shrink-0">
            <a
              href={`#${group.id}`}
              aria-current={active === group.id ? "true" : undefined}
              onClick={() => setActive(group.id)}
              className={cn(
                "inline-flex h-8 items-center rounded-full px-3 text-sm text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50",
                "aria-[current=true]:bg-primary/10 aria-[current=true]:font-medium aria-[current=true]:text-primary dark:aria-[current=true]:bg-muted dark:aria-[current=true]:text-foreground"
              )}
            >
              {group.name}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}

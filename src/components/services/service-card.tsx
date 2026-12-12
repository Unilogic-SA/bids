import Link from "next/link"

import { IconChevronRight } from "@tabler/icons-react"

import { Badge } from "@/components/ui/badge"
import { servicePath, servicePriceLabel, type Service } from "@/lib/services/catalogue"
import { cn } from "@/lib/utils"

/** Cost or Time: a small muted label over a bold value (service detail side card). */
export function ServiceFact({ label, value, large = false }: { label: string; value: string; large?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={large ? "text-xl font-semibold tracking-tight md:text-2xl" : "text-sm font-semibold"}>{value}</dd>
    </div>
  )
}

/**
 * One card in the services store: name, one line, then price and time, with a
 * chevron on the right. The whole card is the link; the one Request button
 * lives on the service page.
 */
export function ServiceCard({ service }: { service: Service }) {
  return (
    <Link
      href={servicePath(service.slug)}
      className={cn(
        "group flex h-full items-center gap-4 rounded-xl bg-card p-4 text-card-foreground ring-1 ring-foreground/10 outline-none transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/30 md:p-5",
      )}
    >
      <article className="min-w-0 flex-1">
        <h2 className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm leading-6 font-semibold">
          {service.name}
          {service.popular ? <Badge>Most popular</Badge> : null}
        </h2>
        <p className="truncate text-sm leading-6 text-muted-foreground">{service.summary}</p>
        <p className="text-sm leading-6">
          <span className="font-semibold tabular-nums">{servicePriceLabel(service.price)}</span>
          <span className="text-muted-foreground"> · {service.turnaround}</span>
        </p>
      </article>
      <IconChevronRight
        aria-hidden="true"
        className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
      />
    </Link>
  )
}

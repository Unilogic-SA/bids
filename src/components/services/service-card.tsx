import Link from "next/link"

import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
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
 * One compact row in the services store: name, one line, then price and time,
 * with a blue Request on the right. The whole card is the link, so the Request
 * pill is drawn like a button but is not a second control.
 */
export function ServiceCard({ service }: { service: Service }) {
  return (
    <Link
      href={servicePath(service.slug)}
      className={cn(
        "group flex h-full items-center gap-4 rounded-lg border border-l-[3px] border-l-primary bg-card py-3 pr-3 pl-4 text-card-foreground outline-none hover:border-primary focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/50",
        service.popular && "border-primary",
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
      <span aria-hidden="true" className={cn(buttonVariants({ size: "sm" }), "shrink-0")}>
        Request
      </span>
    </Link>
  )
}

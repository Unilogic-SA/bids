import Link from "next/link"
import { IconChevronRight } from "@tabler/icons-react"

import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { servicePath, servicePriceLabel, type Service } from "@/lib/services/catalogue"
import { ServiceIcon } from "./service-icon"

/** Cost or Time: a small muted label over a bold value. */
export function ServiceFact({ label, value, large = false }: { label: string; value: string; large?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={large ? "text-xl font-semibold tracking-tight md:text-2xl" : "text-sm font-semibold"}>{value}</dd>
    </div>
  )
}

export function ServiceCard({ service }: { service: Service }) {
  return (
    <Link
      href={servicePath(service.slug)}
      className="group flex h-full flex-col rounded-xl border bg-card text-card-foreground outline-none transition-colors hover:border-foreground/20 hover:bg-muted/30 focus-visible:ring-2 focus-visible:ring-ring/50"
    >
      <article className="flex h-full flex-col">
        <div className="flex grow flex-col gap-3 p-4">
          <span className="flex size-9 items-center justify-center rounded-lg border bg-muted/50 text-muted-foreground group-hover:text-foreground">
            <ServiceIcon name={service.icon} className="size-5" />
          </span>
          <div className="space-y-1">
            <h3 className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold leading-6">
              {service.name}
              {service.popular ? <Badge variant="secondary">Most popular</Badge> : null}
            </h3>
            <p className="text-sm leading-6 text-muted-foreground">{service.summary}</p>
          </div>
        </div>
        <Separator />
        <div className="flex items-end gap-6 px-4 py-3">
          <dl className="flex gap-6">
            <ServiceFact label="Cost" value={servicePriceLabel(service.price)} />
            <ServiceFact label="Time" value={service.turnaround} />
          </dl>
          <span className="ml-auto inline-flex shrink-0 items-center gap-0.5 text-sm font-medium text-primary dark:text-foreground">
            Request
            <IconChevronRight
              aria-hidden="true"
              className="size-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
            />
          </span>
        </div>
      </article>
    </Link>
  )
}

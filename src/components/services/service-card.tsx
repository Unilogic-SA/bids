import Link from "next/link"

import { IconArrowRight, IconCheck, IconChevronRight } from "@tabler/icons-react"

import { servicePath, type Service } from "@/lib/services/catalogue"
import { ServiceIcon } from "./service-icon"

const SURFACE =
  "group flex h-full rounded-xl bg-card text-card-foreground ring-1 ring-foreground/10 outline-none transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50"

/**
 * One of the two services. The whole card is the link; the request form lives on
 * the service's own page. `compact` is the short version beside someone's own
 * requests.
 */
export function ServiceCard({ service, compact = false, heading: Heading = "h3" }: { service: Service; compact?: boolean; heading?: "h2" | "h3" }) {
  const icon = (
    <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
      <ServiceIcon name={service.icon} className="size-5" />
    </span>
  )
  if (compact)
    return (
      <Link href={servicePath(service.slug)} className={`${SURFACE} items-center gap-3 p-4`}>
        {icon}
        <span className="grid min-w-0 flex-1 gap-0.5">
          <Heading className="text-sm font-semibold">{service.name}</Heading>
          <span className="text-sm leading-5 text-muted-foreground">{service.summary}</span>
        </span>
        <IconChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
      </Link>
    )
  return (
    <Link href={servicePath(service.slug)} className={`${SURFACE} flex-col gap-4 p-5 md:p-6`}>
      {icon}
      <span className="grid gap-1.5">
        <Heading className="text-base font-semibold tracking-tight">{service.name}</Heading>
        <span className="text-sm leading-6 text-muted-foreground">{service.summary}</span>
      </span>
      <ul className="flex flex-1 flex-col gap-2 text-sm leading-6">
        {service.included.slice(0, 3).map((item) => (
          <li key={item} className="flex gap-2">
            <IconCheck aria-hidden="true" className="mt-1 size-4 shrink-0 text-primary" />
            {item}
          </li>
        ))}
      </ul>
      <span className="inline-flex items-center gap-1 text-sm font-medium text-primary dark:text-chart-1">
        {service.action}
        <IconArrowRight aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  )
}

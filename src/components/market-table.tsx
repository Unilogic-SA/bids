import Link from "next/link"

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

export type MarketTableRow = {
  name: string
  href: string
  open: number
  closingThisWeek: number
}

const number = (value: number) => value.toLocaleString("en-ZA")

// A browse table where the counts are the texture: name, open tenders with an
// inline bar scaled to the largest row, and how many close in the next 7 days.
export function MarketTable({
  caption,
  nameLabel,
  rows,
}: {
  caption: string
  nameLabel: string
  rows: MarketTableRow[]
}) {
  const max = Math.max(1, ...rows.map((row) => row.open))
  return (
    <div className="overflow-hidden rounded-lg border bg-card">
      <Table className="table-fixed text-sm">
        <caption className="sr-only">{caption}</caption>
        <TableHeader className="bg-canvas">
          <TableRow className="hover:bg-transparent">
            <TableHead className="h-9 w-[50%] pl-4 text-xs font-medium text-muted-foreground sm:w-[45%]">{nameLabel}</TableHead>
            <TableHead className="h-9 w-[22%] text-right sm:w-[38%] text-xs font-medium text-muted-foreground sm:text-left">
              Open tenders
            </TableHead>
            <TableHead className="h-9 pr-4 text-right text-xs font-medium text-muted-foreground">
              <span className="sm:hidden">Next 7 days</span>
              <span className="hidden sm:inline">Closing in 7 days</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.href} className="group/market relative">
              <TableCell className="max-w-0 py-2.5 pl-4 whitespace-normal sm:max-w-none">
                <Link
                  href={row.href}
                  className="font-medium text-link underline-offset-[3px] outline-none after:absolute after:inset-0 after:content-[''] group-hover/market:underline focus-visible:underline"
                >
                  {row.name}
                </Link>
              </TableCell>
              <TableCell className="py-2.5">
                <div className="flex items-center justify-end gap-3 sm:justify-start">
                  <span className="w-10 shrink-0 font-semibold tabular-nums sm:text-right">{number(row.open)}</span>
                  <span aria-hidden="true" className="hidden h-1.5 flex-1 overflow-hidden rounded-full bg-muted sm:block">
                    <span
                      className="block h-full rounded-full bg-chart-2/70"
                      style={{ width: `${row.open ? Math.max(2, (row.open / max) * 100) : 0}%` }}
                    />
                  </span>
                </div>
              </TableCell>
              <TableCell className="py-2.5 pr-4 text-right tabular-nums text-muted-foreground">
                {row.closingThisWeek ? number(row.closingThisWeek) : "–"}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

export function StatFigures({ items }: { items: { label: string; value: string }[] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:flex sm:flex-wrap sm:gap-x-12">
      {items.map((item) => (
        <div key={item.label} className="flex flex-col gap-0.5">
          <dt className="order-2 text-[0.8125rem] text-muted-foreground">{item.label}</dt>
          <dd className="order-1 text-headline tabular-nums">{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}

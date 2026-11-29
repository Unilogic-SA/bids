import Link from "next/link"

import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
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

// A browse table: name, open tenders and how many close in the next 7 days.
export function MarketTable({
  caption,
  nameLabel,
  rows,
}: {
  caption: string
  nameLabel: string
  rows: MarketTableRow[]
}) {
  return (
    <div className="overflow-hidden rounded-lg border">
      <Table className="table-fixed text-sm">
        <caption className="sr-only">{caption}</caption>
        <TableHeader>
          <TableRow>
            <TableHead className="w-[60%] pl-4">{nameLabel}</TableHead>
            <TableHead className="text-right">Open</TableHead>
            <TableHead className="pr-4 text-right">
              <span className="sm:hidden">Next 7 days</span>
              <span className="hidden sm:inline">Closing in 7 days</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.href}>
              <TableCell className="pl-4 whitespace-normal">
                <Link href={row.href} className="font-medium underline-offset-4 hover:underline">
                  {row.name}
                </Link>
              </TableCell>
              <TableCell className="text-right font-medium tabular-nums">{number(row.open)}</TableCell>
              <TableCell className="pr-4 text-right tabular-nums text-muted-foreground">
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
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))]">
      {items.map((item) => (
        <Card key={item.label} size="sm">
          <CardHeader>
            <CardDescription>{item.label}</CardDescription>
            <CardTitle className="text-2xl font-semibold tabular-nums">{item.value}</CardTitle>
          </CardHeader>
        </Card>
      ))}
    </div>
  )
}

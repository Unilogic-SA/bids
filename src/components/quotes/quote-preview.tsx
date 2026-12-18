import type { CustomerQuote } from "@/lib/quotes/pdf"

/** What the customer will see: the same fields the PDF is drawn from. */
export function QuotePreview({ data }: { data: CustomerQuote }) {
  return (
    <div className="overflow-x-auto rounded-lg border bg-muted/30 p-3 sm:p-6">
      <article aria-label={`Customer view of quote ${data.number}`} className="mx-auto min-w-[34rem] max-w-[48rem] bg-white px-10 py-10 text-[13px] text-neutral-800 shadow-sm ring-1 ring-black/5">
        <div className="flex items-start justify-between gap-6">
          <div className="space-y-4">
            <div>
              <h2 className="text-2xl font-semibold text-neutral-900">Quote</h2>
              <p className="mt-2">Quote Number {data.number}</p>
            </div>
            {data.subject ? (
              <div className="max-w-md">
                <p className="text-xs text-neutral-500">Subject</p>
                <p className="whitespace-pre-line">{data.subject}</p>
              </div>
            ) : null}
            <div>
              <p className="text-xs text-neutral-500">Date</p>
              <p>{data.issueDate}</p>
            </div>
            {data.validUntil ? (
              <div>
                <p className="text-xs text-neutral-500">Valid Until</p>
                <p>{data.validUntil}</p>
              </div>
            ) : null}
          </div>
          {data.logo ? (
            // eslint-disable-next-line @next/next/no-img-element -- local data URL logo
            <img src={data.logo} alt="" className="size-36 object-contain" />
          ) : null}
        </div>
        <div className="mt-10 grid grid-cols-[1fr_1fr] gap-8">
          <AddressBlock label="To" rows={data.to} />
          <AddressBlock label="From" rows={data.from} />
        </div>
        <table className="mt-10 w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-neutral-200 text-xs text-neutral-500">
              <th className="w-6 py-2 font-normal">#</th>
              <th className="py-2 font-normal">Item</th>
              <th className="w-20 py-2 text-center font-normal">Quantity</th>
              <th className="w-28 py-2 text-right font-normal">Price</th>
              <th className="w-28 py-2 text-right font-normal">Amount</th>
            </tr>
          </thead>
          <tbody>
            {data.lines.map((line, index) => (
              <tr key={index} className="border-b border-neutral-200 align-top">
                <td className="py-3 pr-2 tabular-nums text-neutral-500">{line.number}</td>
                <td className="max-w-64 py-3 pr-4">
                  <p>{line.item}</p>
                  {line.description ? <p className="mt-0.5 whitespace-pre-line text-xs text-neutral-600">{line.description}</p> : null}
                </td>
                <td className="py-3 text-center tabular-nums">{line.quantity}</td>
                <td className="py-3 text-right tabular-nums">{line.price}</td>
                <td className="py-3 text-right tabular-nums">{line.amount}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <dl className="ml-auto mt-4 w-1/2 border-b border-neutral-200 pb-3">
          {data.totals.map((total, index) => (
            <div key={total.label} className={index === data.totals.length - 1 ? "flex justify-between pt-1 font-semibold" : "flex justify-between pb-1"}>
              <dt>{total.label}</dt>
              <dd className="tabular-nums">{total.value}</dd>
            </div>
          ))}
          {data.vatNote ? <p className="pt-1 text-xs text-neutral-500">{data.vatNote}</p> : null}
        </dl>
        {data.notes ? <TextBlock label="Notes" value={data.notes} /> : null}
        {data.paymentDetails ? <TextBlock label="Payment details" value={data.paymentDetails} /> : null}
      </article>
    </div>
  )
}

function AddressBlock({ label, rows }: { label: string; rows: string[] }) {
  return (
    <div className="min-w-0 text-xs leading-5">
      <p className="text-neutral-500">{label}</p>
      {rows.map((row, index) => (
        <p key={index} className={index === 0 ? "text-[13px]" : undefined}>
          {row}
        </p>
      ))}
    </div>
  )
}

function TextBlock({ label, value }: { label: string; value: string }) {
  return (
    <div className="mt-8 text-xs leading-5">
      <p className="text-neutral-500">{label}</p>
      <p className="whitespace-pre-line">{value}</p>
    </div>
  )
}

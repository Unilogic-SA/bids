import type { ReactNode } from "react"

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"

export type PublicFaqItem = {
  question: string
  answer: ReactNode
}

/**
 * Split FAQ for public reading pages: a short intro column beside an accordion.
 * Stacks on narrow screens. Answers stay short; the page body carries the detail.
 */
export function PublicFaq({
  id,
  title,
  description,
  items,
  aside,
}: {
  id: string
  title: string
  description: string
  items: PublicFaqItem[]
  aside?: ReactNode
}) {
  return (
    <section
      aria-labelledby={id}
      className="grid gap-4 border-t pt-8 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:gap-10"
    >
      <div className="flex flex-col gap-2">
        <h2 id={id} className="text-base font-semibold">
          {title}
        </h2>
        <p className="text-sm leading-6 text-muted-foreground">{description}</p>
        {aside ? <div className="text-sm leading-6">{aside}</div> : null}
      </div>
      <Accordion type="single" collapsible>
        {items.map((item, index) => (
          <AccordionItem key={item.question} value={`${id}-${index}`}>
            <AccordionTrigger className="px-3 py-3 text-sm leading-6 no-underline! hover:underline">
              {item.question}
            </AccordionTrigger>
            <AccordionContent className="px-1 text-sm leading-6 text-muted-foreground">
              {item.answer}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  )
}

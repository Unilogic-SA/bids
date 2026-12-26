import { Fragment } from "react"

const LINK = /(https?:\/\/[^\s<>"']+)/g
const TRAILING = /[.,;:!?)\]]+$/

/** What someone typed, with its line breaks and working web links. Nothing else is interpreted. */
export function MessageText({ text }: { text: string }) {
  return (
    <span className="whitespace-pre-wrap">
      {text.split(LINK).map((part, index) => {
        if (index % 2 === 0) return <Fragment key={index}>{part}</Fragment>
        const href = part.replace(TRAILING, "")
        return (
          <Fragment key={index}>
            <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="break-all underline underline-offset-4">
              {href}
            </a>
            {part.slice(href.length)}
          </Fragment>
        )
      })}
    </span>
  )
}

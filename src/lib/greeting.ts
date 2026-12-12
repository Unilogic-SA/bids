/**
 * The short hello a signed-in person sees when they sign in or come back
 * after a while (see `shell-greeting.tsx`). Pure functions, so the time
 * slots, wording and "come back" rule can be tested without a browser.
 */

export type GreetingSlot = "early" | "morning" | "afternoon" | "evening" | "late"

export type GreetingLine = {
  id: string
  /** The hello itself, in one of South Africa's languages or slang. */
  hello: string
  /** An optional short follow-on, in English. `{day}` becomes the weekday. */
  rest?: string
  emoji: string
}

/** Away at least this long counts as coming back. */
export const GREETING_AWAY_MS = 30 * 60 * 1000

const LINES: Record<GreetingSlot | "weekend", GreetingLine[]> = {
  early: [
    { id: "early-molo", hello: "Molo", rest: "You're up early", emoji: "☕" },
    { id: "early-avuxeni", hello: "Avuxeni", rest: "Early start today", emoji: "🌅" },
    { id: "early-dumela", hello: "Dumela", rest: "Up before the sun", emoji: "🌄" },
    { id: "early-goeie-more", hello: "Goeie môre", rest: "Early one, hey", emoji: "☕" },
  ],
  morning: [
    { id: "morning-goeie-more", hello: "Goeie môre", emoji: "☀️" },
    { id: "morning-molo", hello: "Molo", rest: "Coffee first?", emoji: "☕" },
    { id: "morning-sawubona", hello: "Sawubona", emoji: "🌞" },
    { id: "morning-avuxeni", hello: "Avuxeni", emoji: "🌤️" },
    { id: "morning-thobela", hello: "Thobela", rest: "Good to see you", emoji: "👋" },
  ],
  afternoon: [
    { id: "afternoon-howzit", hello: "Howzit", emoji: "🤙" },
    { id: "afternoon-sawubona", hello: "Sawubona", rest: "Good to see you", emoji: "🙌" },
    { id: "afternoon-dumela", hello: "Dumela", emoji: "☀️" },
    { id: "afternoon-goeie-middag", hello: "Goeie middag", emoji: "🌤️" },
    { id: "afternoon-lotjhani", hello: "Lotjhani", emoji: "✌️" },
  ],
  evening: [
    { id: "evening-goeie-naand", hello: "Goeie naand", emoji: "🌇" },
    { id: "evening-molo", hello: "Molo", rest: "Still going?", emoji: "🌆" },
    { id: "evening-thobela", hello: "Thobela", emoji: "🔥" },
    { id: "evening-sho", hello: "Sho", rest: "Evening shift?", emoji: "🌙" },
  ],
  late: [
    { id: "late-molo", hello: "Molo", rest: "Up late tonight", emoji: "🌙" },
    { id: "late-eita", hello: "Eita", rest: "Still at it?", emoji: "✨" },
    { id: "late-sawubona", hello: "Sawubona", rest: "Late one, hey", emoji: "🌙" },
  ],
  // Added to the morning and afternoon lines on Saturdays and Sundays.
  weekend: [
    { id: "weekend-howzit", hello: "Howzit", rest: "Working on a {day}?", emoji: "🔥" },
    { id: "weekend-aweh", hello: "Aweh", rest: "Lekker {day} so far?", emoji: "☀️" },
  ],
}

/** Every line, for the PR and for tests. */
export const ALL_GREETING_LINES: GreetingLine[] = Object.values(LINES).flat()

/** The part of the day, from the device's own clock. */
export function greetingSlot(date: Date): GreetingSlot {
  const hour = date.getHours()
  if (hour >= 4 && hour < 7) return "early"
  if (hour >= 7 && hour < 12) return "morning"
  if (hour >= 12 && hour < 17) return "afternoon"
  if (hour >= 17 && hour < 21) return "evening"
  return "late"
}

export function greetingPool(date: Date): GreetingLine[] {
  const slot = greetingSlot(date)
  const day = date.getDay()
  const weekendDay = (day === 0 || day === 6) && (slot === "morning" || slot === "afternoon")
  return weekendDay ? [...LINES[slot], ...LINES.weekend] : LINES[slot]
}

/** Picks a line for now, never the one shown last time when there is a choice. */
export function pickGreeting(date: Date, lastId: string | null, random: () => number = Math.random): GreetingLine {
  const pool = greetingPool(date)
  const fresh = pool.filter((line) => line.id !== lastId)
  const choices = fresh.length ? fresh : pool
  return choices[Math.min(choices.length - 1, Math.floor(random() * choices.length))]
}

/** The first word of the display name; never an email address. */
export function greetingName(displayName: string | null | undefined): string | null {
  const first = displayName?.trim().split(/\s+/)[0]
  if (!first || first.includes("@") || first.length > 24) return null
  return first
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]

/** "Molo, Mbasa. You're up early" or, without a name, "Molo, you're up early". */
export function greetingText(line: GreetingLine, name: string | null, date: Date): string {
  const rest = line.rest?.replace("{day}", WEEKDAYS[date.getDay()])
  if (name) return rest ? `${line.hello}, ${name}. ${rest}` : `${line.hello}, ${name}`
  if (!rest) return line.hello
  return `${line.hello}, ${rest.charAt(0).toLowerCase()}${rest.slice(1)}`
}

/** True on a first visit in this browser, or after being away long enough. */
export function isReturn(now: number, lastActive: number | null): boolean {
  if (lastActive === null || !Number.isFinite(lastActive)) return true
  return now - lastActive >= GREETING_AWAY_MS
}

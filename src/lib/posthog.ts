import type { PostHog } from "posthog-js"

declare global {
  interface Window {
    posthog?: PostHog
  }
}

// posthog-js is imported only by src/instrumentation-client.ts, which runs in the
// browser alone. Everything else reaches the client through this file, so the library
// stays out of the server (Cloudflare Worker) bundle. While it downloads, calls wait
// here and run in order once it is ready. Where PostHog is off, calls do nothing.
type Call = (client: PostHog) => void

// Null unless PostHog is on its way.
let queue: Call[] | null = null
// A page stuck offline must not collect calls for ever.
const QUEUE_LIMIT = 200

const run = (call: Call) => {
  if (typeof window === "undefined") return
  if (window.posthog?.__loaded) call(window.posthog)
  else if (queue && queue.length < QUEUE_LIMIT) queue.push(call)
}

const onEarlyError = (event: ErrorEvent) => {
  if (event.error) posthog.captureException(event.error)
}
const onEarlyRejection = (event: PromiseRejectionEvent) => posthog.captureException(event.reason)

/** Starts keeping calls, and uncaught errors, until PostHog has loaded. */
export function openPostHogQueue() {
  queue = []
  window.addEventListener("error", onEarlyError)
  window.addEventListener("unhandledrejection", onEarlyRejection)
}

/** Sends what was kept and hands over to PostHog. Null drops it: PostHog didn't load. */
export function flushPostHogQueue(client: PostHog | null) {
  const waiting = queue ?? []
  queue = null
  window.removeEventListener("error", onEarlyError)
  window.removeEventListener("unhandledrejection", onEarlyRejection)
  if (!client) return
  window.posthog = client
  for (const call of waiting) call(client)
}

export const posthog = {
  /** PostHog is running, or on its way and keeping calls for later. */
  get active() {
    return typeof window !== "undefined" && (window.posthog?.__loaded === true || queue !== null)
  },
  // The time is noted now, so a call that waits still reports when it happened.
  capture: (...[name, properties, options]: Parameters<PostHog["capture"]>) => {
    const timestamp = options?.timestamp ?? new Date()
    run((client) => void client.capture(name, properties, { ...options, timestamp }))
  },
  captureException: (...args: Parameters<PostHog["captureException"]>) => run((client) => void client.captureException(...args)),
  identify: (...args: Parameters<PostHog["identify"]>) => run((client) => client.identify(...args)),
  reset: (...args: Parameters<PostHog["reset"]>) => run((client) => client.reset(...args))
}

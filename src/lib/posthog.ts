import type { PostHog } from "posthog-js"

declare global {
  interface Window {
    posthog?: PostHog
  }
}

// posthog-js is imported only by src/instrumentation-client.ts, which runs in the
// browser alone. Everything else reaches the client through window, so the library
// stays out of the server (Cloudflare Worker) bundle. Calls are no-ops until it loads.
const client = () => (typeof window !== "undefined" && window.posthog?.__loaded ? window.posthog : undefined)

export const posthog = {
  get loaded() {
    return client() !== undefined
  },
  capture: (...args: Parameters<PostHog["capture"]>) => void client()?.capture(...args),
  captureException: (...args: Parameters<PostHog["captureException"]>) => void client()?.captureException(...args),
  identify: (...args: Parameters<PostHog["identify"]>) => void client()?.identify(...args),
  reset: (...args: Parameters<PostHog["reset"]>) => void client()?.reset(...args)
}

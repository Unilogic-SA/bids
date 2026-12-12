import { isMeasurementHost } from "@/lib/google-analytics"
import { flushPostHogQueue, openPostHogQueue } from "@/lib/posthog"

// Leave a missing token unset and the client uninitialized rather than passing an empty or placeholder key.
const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim()
// PR Previews run the same production build; only the live site (or local dev) reports to PostHog.
const reportingHost = process.env.NODE_ENV === "development" || isMeasurementHost(window.location.hostname)

if (token && reportingHost) void startPostHog(token)
else if (!token && process.env.NODE_ENV === "development") {
  // A warning, not an error: a local run without analytics is expected and should not read as a failure.
  console.warn(
    "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN is configured",
  )
}

/**
 * Loads PostHog at once, but as its own file: it is the largest script on the
 * site, and importing it directly kept every page unresponsive until it had
 * arrived. Calls and errors from before then wait in a queue (src/lib/posthog.ts).
 */
async function startPostHog(projectToken: string) {
  openPostHogQueue()
  try {
    const { default: posthog } = await import("posthog-js")
    posthog.init(projectToken, {
      api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim() || "https://eu.i.posthog.com",
      // Include the defaults option as required by PostHog
      defaults: "2026-08-30",
      // Enables capturing unhandled exceptions via Error Tracking
      capture_exceptions: true,
      // Turn on debug in development mode
      debug: process.env.NODE_ENV === "development",
    })
    flushPostHogQueue(posthog)
  } catch {
    // Without PostHog (blocked, or offline) the app carries on and reports nothing.
    flushPostHogQueue(null)
  }
}

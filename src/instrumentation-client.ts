import posthog from "posthog-js"
import { isMeasurementHost } from "@/lib/google-analytics"

// Leave a missing token unset and the client uninitialized rather than passing an empty or placeholder key.
const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim()
// PR Previews run the same production build; only the live site (or local dev) reports to PostHog.
const reportingHost = process.env.NODE_ENV === "development" || isMeasurementHost(window.location.hostname)

if (token && reportingHost) {
  posthog.init(token, {
    api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim() || "https://eu.i.posthog.com",
    // Include the defaults option as required by PostHog
    defaults: "2026-08-30",
    // Enables capturing unhandled exceptions via Error Tracking
    capture_exceptions: true,
    // Turn on debug in development mode
    debug: process.env.NODE_ENV === "development",
  })
  // The rest of the app uses this through src/lib/posthog.ts, keeping posthog-js out of the server bundle.
  window.posthog = posthog
} else if (!token && process.env.NODE_ENV === "development") {
  // A warning, not an error: a local run without analytics is expected and should not read as a failure.
  console.warn(
    "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN is configured",
  )
}

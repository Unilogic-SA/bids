import { SeverityNumber, type AnyValueMap } from "@opentelemetry/api-logs"
import { OTLPLogExporter } from "@opentelemetry/exporter-logs-otlp-http"
import { resourceFromAttributes } from "@opentelemetry/resources"
import { BatchLogRecordProcessor, LoggerProvider } from "@opentelemetry/sdk-logs"
import { after } from "next/server"

/**
 * Server-side log export to PostHog Logs (OTLP over HTTP).
 *
 * Only lines emitted through `logToPostHog` are exported; the app's existing
 * console output is untouched. To route the app's other logging here too, call
 * `logToPostHog` from that logging helper.
 *
 * The provider is built lazily on first use, so boot never waits on PostHog.
 * Without a token, this is a no-op (one warning outside production).
 */
type Level = "info" | "warn" | "error"

const severity: Record<Level, SeverityNumber> = {
  info: SeverityNumber.INFO,
  warn: SeverityNumber.WARN,
  error: SeverityNumber.ERROR
}

let provider: LoggerProvider | null | undefined

function getProvider(): LoggerProvider | null {
  if (provider !== undefined) return provider
  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim()
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim().replace(/\/+$/, "")
  if (!token || !host) {
    if (process.env.NODE_ENV !== "production")
      console.warn(
        `${token ? "NEXT_PUBLIC_POSTHOG_HOST" : "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN"} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${token ? "NEXT_PUBLIC_POSTHOG_HOST" : "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN"} is configured`
      )
    provider = null
    return provider
  }
  provider = new LoggerProvider({
    resource: resourceFromAttributes({ "service.name": "openbid-web" }),
    processors: [
      new BatchLogRecordProcessor({
        exporter: new OTLPLogExporter({
          url: `${host}/i/v1/logs`,
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }
        })
      })
    ]
  })
  return provider
}

/** Emit one structured line to PostHog Logs. Never throws and never blocks the caller. */
export function logToPostHog(level: Level, body: string, attributes: AnyValueMap = {}): void {
  try {
    const loggerProvider = getProvider()
    if (!loggerProvider) return
    loggerProvider.getLogger("openbid-web").emit({ body, severityNumber: severity[level], severityText: level.toUpperCase(), attributes })
    // Flush after the response is sent so a short-lived worker does not drop the batch.
    after(() => loggerProvider.forceFlush().catch(() => {}))
  } catch {
    // Logging must never fail the app's own work.
  }
}

"use client"

import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { usePathname } from "next/navigation"
import Script from "next/script"
import {
  analyticsAllowed,
  analyticsChoice,
  currentCampaign,
  googleMeasurementId,
  isMeasurementPage,
  measurementTitle,
  nextMeasurementContext,
  setAnalyticsChoice,
  subscribeAnalyticsChoice,
  trackGoogleEvent,
} from "@/lib/google-analytics"
import { Button } from "@/components/ui/button"

const serverChoice = () => null
const serverAllowed = () => false
const PREFERENCES_EVENT = "openbids:analytics-preferences"

/**
 * "Analytics preferences" as a quiet footer link, once a choice is made. It
 * reopens the consent card, so nothing floats over the page.
 */
export function AnalyticsPreferencesLink({ className }: { className?: string }) {
  const id = googleMeasurementId(process.env.NEXT_PUBLIC_GOOGLE_ANALYTICS_ID)
  const choice = useSyncExternalStore(subscribeAnalyticsChoice, analyticsChoice, serverChoice)
  // The consent card only renders on measured pages, so the link does too.
  const measured = isMeasurementPage(usePathname())
  if (!id || choice === null || !measured) return null
  return (
    <button
      type="button"
      className={className}
      onClick={() => window.dispatchEvent(new Event(PREFERENCES_EVENT))}
    >
      Analytics preferences
    </button>
  )
}

export function GoogleAnalytics() {
  const pathname = usePathname()
  const id = googleMeasurementId(process.env.NEXT_PUBLIC_GOOGLE_ANALYTICS_ID)
  const [ready, setReady] = useState(false)
  const [preferencesOpen, setPreferencesOpen] = useState(false)
  const choice = useSyncExternalStore(subscribeAnalyticsChoice, analyticsChoice, serverChoice)
  const lastMeasuredPath = useRef<string | null>(null)
  const publicPage = isMeasurementPage(pathname)
  const allowed = useSyncExternalStore(subscribeAnalyticsChoice, analyticsAllowed, serverAllowed)

  useEffect(() => {
    const open = () => setPreferencesOpen(true)
    window.addEventListener(PREFERENCES_EVENT, open)
    return () => window.removeEventListener(PREFERENCES_EVENT, open)
  }, [])

  useEffect(() => {
    if (!id) return
    // Google respects this flag even after its script has loaded on a previous page.
    Object.assign(window, { [`ga-disable-${id}`]: !publicPage || !allowed })
    if (!publicPage || !allowed) {
      window.openbidsMeasurementContext = undefined
      lastMeasuredPath.current = null
      return
    }
    currentCampaign()
    if (!ready || !window.gtag) return
    const context = nextMeasurementContext(
      new URL(window.location.href),
      window.openbidsMeasurementContext,
      document.referrer
    )
    window.openbidsMeasurementContext = context
    window.gtag("config", id, {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      page_location: context.location,
      page_referrer: context.referrer,
      page_title: measurementTitle(pathname),
    })
    const sendPageView = () =>
      window.gtag?.("event", "page_view", {
        send_to: id,
        page_location: context.location,
        page_referrer: context.referrer,
        page_title: measurementTitle(window.location.pathname),
      })
    if (lastMeasuredPath.current !== pathname) {
      sendPageView()
      lastMeasuredPath.current = pathname
    }
    // Mirror existing declarative Umami events without sending URLs or contact values.
    const onClick = (event: MouseEvent) => {
      const element =
        event.target instanceof Element
          ? event.target.closest<HTMLElement>("[data-umami-event]")
          : null
      if (!element) return
      const data = Object.fromEntries(
        Object.entries(element.dataset)
          .filter(([key]) => key.startsWith("umamiEvent") && key !== "umamiEvent")
          .map(([key, value]) => [
            key
              .slice(10)
              .replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)
              .replace(/^_/, ""),
            value,
          ])
      )
      trackGoogleEvent(element.dataset.umamiEvent || "", data)
    }
    document.addEventListener("click", onClick)
    return () => document.removeEventListener("click", onClick)
  }, [allowed, id, pathname, publicPage, ready])

  if (!id || !publicPage) return null
  return (
    <>
      {choice === null || preferencesOpen ? (
        <div
          role="region"
          aria-label="Optional Google analytics"
          className="fixed inset-x-3 bottom-3 z-50 flex flex-col gap-3 rounded-lg bg-popover p-3 text-xs/relaxed text-popover-foreground shadow-lg ring-1 ring-foreground/10 duration-200 animate-in fade-in-0 slide-in-from-bottom-2 sm:inset-x-auto sm:right-4 sm:bottom-4 sm:w-64"
        >
          <p className="text-muted-foreground">
            <span className="text-foreground">We use optional Google analytics cookies.</span>{" "}
            Learn{" "}
            <a
              href="https://policies.google.com/technologies/partner-sites"
              target="_blank"
              rel="noreferrer"
              className="text-foreground underline underline-offset-4 hover:text-primary"
            >
              how Google uses data
            </a>
            .
          </p>
          <div className="flex items-center justify-between gap-2">
            <Button
              size="sm"
              variant="ghost"
              className="-ml-2 text-muted-foreground"
              onClick={() => {
                setAnalyticsChoice("declined")
                setPreferencesOpen(false)
              }}
            >
              No thanks
            </Button>
            <Button
              size="sm"
              className="relative min-w-24 overflow-hidden before:pointer-events-none before:absolute before:inset-y-0 before:left-0 before:w-1/2 before:animate-shimmer before:bg-linear-to-r before:from-transparent before:via-primary-foreground/35 before:to-transparent motion-reduce:before:hidden"
              onClick={() => {
                setAnalyticsChoice("allowed")
                setPreferencesOpen(false)
              }}
            >
              Allow
            </Button>
          </div>
        </div>
      ) : null}
      {allowed && (
        <Script
          id="openbids-google-bootstrap"
          strategy="afterInteractive"
          onReady={() => setReady(true)}
        >
          {`window.dataLayer = window.dataLayer || [];
        window.gtag = window.gtag || function(){window.dataLayer.push(arguments);};
        window.gtag('js', new Date());`}
        </Script>
      )}
      {allowed && ready && (
        <Script
          id="openbids-google-analytics"
          src={`https://www.googletagmanager.com/gtag/js?id=${id}`}
          strategy="afterInteractive"
        />
      )}
    </>
  )
}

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
          className="fixed inset-x-0 bottom-0 z-50 border-t bg-background/95 backdrop-blur"
        >
          <div className="mx-auto flex w-full max-w-7xl items-center gap-x-3 gap-y-1 px-4 py-1.5 text-xs/relaxed md:px-6">
            <p className="min-w-0 flex-1 text-muted-foreground">
              <span className="text-foreground">
                Allow <span className="hidden sm:inline">optional Google </span>analytics cookies?
              </span>{" "}
              <a
                href="https://policies.google.com/technologies/partner-sites"
                target="_blank"
                rel="noreferrer"
                className="underline underline-offset-4 hover:text-foreground"
              >
                <span className="sm:hidden">Details</span>
                <span className="hidden sm:inline">How Google uses data</span>
              </a>
            </p>
            <div className="flex shrink-0 gap-1.5">
              <Button
                size="sm"
                onClick={() => {
                  setAnalyticsChoice("allowed")
                  setPreferencesOpen(false)
                }}
              >
                Allow
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setAnalyticsChoice("declined")
                  setPreferencesOpen(false)
                }}
              >
                No thanks
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div className="fixed right-2 bottom-2 z-40 rounded-md bg-background/90 backdrop-blur">
          <Button
            variant="ghost"
            size="xs"
            className="text-muted-foreground"
            onClick={() => setPreferencesOpen(true)}
          >
            Analytics preferences
          </Button>
        </div>
      )}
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

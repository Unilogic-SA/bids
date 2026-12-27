import type { Metadata, Viewport } from "next"
import localFont from "next/font/local"
import Script from "next/script"
import "./globals.css"
import { absoluteUrl, SITE_DESCRIPTION, SITE_NAME, publicRobots, stringifyJsonLd } from "@/lib/seo"
import { cn } from "@/lib/utils"
import { AppShell } from "@/components/app-shell/app-shell"
import { SHELL_HINT_SCRIPT } from "@/components/app-shell/shell-hint"
import { NOTICE_SCRIPT } from "@/lib/notice/notice-script"
import { FIRST_LOAD_RECOVERY_SCRIPT } from "@/lib/stale-deployment"
import { THEME_SCRIPT } from "@/lib/theme"
import { HARNESS_SCRIPT } from "@/harness-script"
import { WorkspaceProvider } from "@/components/workspace/workspace-provider"
import { AccountProvider } from "@/components/account/account-provider"
import { EmailGateProvider, EmailGateRunner } from "@/components/account/email-gate"
import { GoogleAnalytics } from "@/components/google-analytics"
import { Toaster } from "@/components/ui/sonner"
import { KeyboardInset } from "@/components/keyboard-inset"

// Inter in two files. English and Afrikaans text needs only the first, so it is
// the only one every visitor downloads. The browser fetches the second when a
// page has one of its letters, such as the Tshivenda ṱ.
const inter = localFont({
  src: "./fonts/inter-latin.woff2",
  weight: "100 900",
  display: "swap",
  variable: "--font-inter",
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+20-7E, U+A0-AC, U+AE-FF, U+131, U+152-153, U+160-161, U+178, U+17D-17E, U+2010-2015, U+2018-201E, U+2020-2022, U+2026, U+202F-2030, U+2032-2033, U+2039-203A, U+2044, U+20AC, U+2122, U+2191, U+2193, U+2212",
    },
  ],
})

const interExtended = localFont({
  src: "./fonts/inter-extended.woff2",
  weight: "100 900",
  display: "swap",
  variable: "--font-inter-extended",
  preload: false,
  adjustFontFallback: false,
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+100-130, U+132-148, U+14A-151, U+154-15F, U+162-177, U+179-17C, U+17F-1C3, U+1C5-24F, U+1E00-1E9B, U+1E9D-1EFF, U+2000-200B, U+2016-2017, U+201F, U+2023-2025, U+2027, U+2031, U+2034-2038, U+203B-2043, U+2045-2055, U+2057, U+205F, U+2070-2071, U+2074-208E, U+2090-209C, U+20A0-20AB, U+20AD-20AF, U+20B1-20B5, U+20B8-20BA, U+20BC-20BF, U+20DB-20DE, U+20E8, U+20F0, U+2100-2101, U+2103, U+2105-2106, U+2109, U+2113, U+2116-2117, U+211E-2121, U+2126, U+212A-212B, U+212E, U+2132, U+213B, U+214D, U+FEFF",
    },
  ],
})

const geistMono = localFont({
  src: "./fonts/geist-mono.woff2",
  weight: "100 900",
  display: "swap",
  variable: "--font-geist-mono",
  // Only a few reference numbers and codes use it, so it never delays a page.
  preload: false,
})

// Phones lay out at device width and stay zoomable for people who need it.
// On Android the keyboard resizes the page, so bottom sheets and sticky bars
// sit above it instead of behind it.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  interactiveWidget: "resizes-content",
}

export const metadata: Metadata = {
  metadataBase: new URL(absoluteUrl()),
  applicationName: SITE_NAME,
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION,
    other: process.env.BING_SITE_VERIFICATION
      ? { "msvalidate.01": process.env.BING_SITE_VERIFICATION }
      : undefined,
  },
  title: {
    default: `${SITE_NAME} - South African public tenders`,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  keywords: [
    "South African tenders",
    "public tenders",
    "government tenders",
    "RFQ",
    "RFP",
    "bid documents",
    "procurement opportunities",
  ],
  openGraph: {
    title: `${SITE_NAME} - South African public tenders`,
    description: SITE_DESCRIPTION,
    url: "/",
    siteName: SITE_NAME,
    locale: "en_ZA",
    type: "website",
    images: [
      {
        url: "/opengraph-image.png",
        width: 1200,
        height: 630,
        alt: "OpenBids — South African public tenders",
      },
    ],
  },
  robots: publicRobots(),
  twitter: {
    card: "summary_large_image",
    images: ["/opengraph-image.png"],
    title: `${SITE_NAME} - South African public tenders`,
    description: SITE_DESCRIPTION,
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      // The shell hint and theme scripts set attributes before hydration.
      suppressHydrationWarning
      className={cn(
        "h-full",
        "antialiased",
        "font-sans",
        inter.variable,
        interExtended.variable,
        geistMono.variable
      )}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: HARNESS_SCRIPT + FIRST_LOAD_RECOVERY_SCRIPT + THEME_SCRIPT + SHELL_HINT_SCRIPT + NOTICE_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: stringifyJsonLd({
              "@context": "https://schema.org",
              "@type": "Organization",
              "@id": `${absoluteUrl("/")}#organization`,
              name: SITE_NAME,
              url: absoluteUrl("/"),
              logo: absoluteUrl("/icon.svg"),
            }),
          }}
        />
        <GoogleAnalytics />
        <AccountProvider>
          <EmailGateProvider>
            <WorkspaceProvider>
              <AppShell>{children}</AppShell>
              <EmailGateRunner />
            </WorkspaceProvider>
          </EmailGateProvider>
        </AccountProvider>
        <KeyboardInset />
        <Toaster />
      </body>
      <Script
        data-website-id="628e3929-8181-451a-b427-8f5746434e4c"
        id="umami-analytics"
        src="https://cloud.umami.is/script.js"
        strategy="afterInteractive"
      />
    </html>
  )
}

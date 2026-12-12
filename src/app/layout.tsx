import type { Metadata, Viewport } from "next"
import localFont from "next/font/local"
import Script from "next/script"
import "./globals.css"
import { absoluteUrl, SITE_DESCRIPTION, SITE_NAME, publicRobots, stringifyJsonLd } from "@/lib/seo"
import { cn } from "@/lib/utils"
import { AppShell } from "@/components/app-shell/app-shell"
import { SHELL_HINT_SCRIPT } from "@/components/app-shell/shell-hint"
import { THEME_SCRIPT } from "@/lib/theme"
import { WorkspaceProvider } from "@/components/workspace/workspace-provider"
import { AccountProvider } from "@/components/account/account-provider"
import { EmailGateProvider, EmailGateRunner } from "@/components/account/email-gate"
import { GoogleAnalytics } from "@/components/google-analytics"
import { Toaster } from "@/components/ui/sonner"
import { KeyboardInset } from "@/components/keyboard-inset"

const inter = localFont({
  src: "./fonts/inter.woff2",
  weight: "100 900",
  display: "swap",
  variable: "--font-sans",
})

const geistMono = localFont({
  src: "./fonts/geist-mono.woff2",
  weight: "100 900",
  display: "swap",
  variable: "--font-geist-mono",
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
        geistMono.variable
      )}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT + SHELL_HINT_SCRIPT }} />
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

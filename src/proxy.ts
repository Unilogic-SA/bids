import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"

import { amrIncludesTotp } from "@/lib/admin/access"
import {
  ADMIN_LOGIN_PATH,
  getSafeAdminNextPath,
} from "@/lib/admin/redirects"

export async function proxy(request: NextRequest) {
  const adminRoute = request.nextUrl.pathname === "/admin" || request.nextUrl.pathname.startsWith("/admin/")
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabasePublishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabasePublishableKey) {
    const response = createNoStoreResponse(request)
    if (!adminRoute || isAdminLoginPath(request.nextUrl.pathname)) return response

    return redirectToAdminLogin(request, response)
  }

  let supabaseResponse = createNoStoreResponse(request)

  const supabase = createServerClient(supabaseUrl, supabasePublishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value)
        })

        supabaseResponse = createNoStoreResponse(request)

        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options)
        })

        Object.entries(headers).forEach(([key, value]) => {
          supabaseResponse.headers.set(key, value)
        })
      },
    },
  })

  // Guests never need an Auth round trip to render public tender results.
  if (!adminRoute && !request.cookies.getAll().some(cookie => cookie.name.startsWith("sb-") && cookie.name.includes("auth-token"))) return supabaseResponse
  let claims = false
  let passedCode = false
  try {
    const { data } = await supabase.auth.getClaims()
    claims = Boolean(data?.claims)
    passedCode = data?.claims?.aal === "aal2" && amrIncludesTotp(data.claims.amr)
  } catch {
    // An unavailable Auth service must not gate public browsing.
  }

  // Admin needs a session that also passed the authenticator code. Sending
  // anything less to the login page here keeps the page that was asked for.
  if (adminRoute && (!claims || !passedCode) && !isAdminLoginPath(request.nextUrl.pathname)) {
    return redirectToAdminLogin(request, supabaseResponse)
  }

  return supabaseResponse
}

export const config = {
  matcher: ["/invitations/:path*", "/workspace", "/api/workspace/:path*", "/admin", "/admin/:path*", "/sign-in", "/sign-up", "/forgot-password", "/account/:path*", "/api/account/session", "/auth/customer/callback", "/auth/confirm"],
}

function createNoStoreResponse(request: NextRequest) {
  const response = NextResponse.next({ request })
  response.headers.set("Cache-Control", "private, no-store")
  if (request.nextUrl.pathname.startsWith("/invitations/")) { response.headers.set("Referrer-Policy", "no-referrer"); response.headers.set("X-Robots-Tag", "noindex, nofollow") }
  return response
}

function redirectToAdminLogin(
  request: NextRequest,
  supabaseResponse: NextResponse
) {
  const loginUrl = new URL(ADMIN_LOGIN_PATH, request.url)
  const requestedPath = `${request.nextUrl.pathname}${request.nextUrl.search}`
  loginUrl.searchParams.set("next", getSafeAdminNextPath(requestedPath))

  const response = NextResponse.redirect(loginUrl)
  supabaseResponse.cookies.getAll().forEach((cookie) => {
    response.cookies.set(cookie)
  })
  supabaseResponse.headers.forEach((value, key) => {
    if (key.toLowerCase() !== "set-cookie") {
      response.headers.set(key, value)
    }
  })
  response.headers.set("Cache-Control", "private, no-store")
  if (request.nextUrl.pathname.startsWith("/invitations/")) { response.headers.set("Referrer-Policy", "no-referrer"); response.headers.set("X-Robots-Tag", "noindex, nofollow") }

  return response
}

function isAdminLoginPath(pathname: string) {
  return pathname === ADMIN_LOGIN_PATH
}

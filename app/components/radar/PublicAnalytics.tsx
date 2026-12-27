"use client"

import { usePathname } from "next/navigation"
import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next"

function publicOnly(event: BeforeSendEvent): BeforeSendEvent | null {
  try {
    const url = new URL(event.url, window.location.origin)
    if (url.origin !== window.location.origin) return null
    const path = url.pathname
    if (
      path !== "/" &&
      path !== "/clear" &&
      path !== "/guide" &&
      !/^\/events\/[a-f0-9]{24}\/?$/.test(path)
    ) return null
    url.search = ""
    url.hash = ""
    return { ...event, url: url.toString() }
  } catch {
    return null
  }
}

export function PublicAnalytics() {
  const pathname = usePathname()
  if (pathname === "/rewards-preview" || pathname === "/rewards-preview/") return null
  return <Analytics beforeSend={publicOnly} />
}

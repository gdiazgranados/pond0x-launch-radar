"use client"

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
  return <Analytics beforeSend={publicOnly} />
}

"use client"

import { useEffect, useState } from "react"
import { usePathname } from "next/navigation"
import type { RadarData } from "../../types/radar"
import { CalibrationLearningPanel } from "./CalibrationLearningPanel"

export function CalibrationLearningMount() {
  const pathname = usePathname()
  // Keep the independent statistics route free of the model calibration panel
  // and its extra refresh loop. Existing routes retain their prior behavior.
  if (pathname === "/statistics" || pathname === "/statistics/") return null
  // Offline replay must never start a live Radar polling loop.
  if (pathname === "/rewards-preview" || pathname === "/rewards-preview/") return null
  return <CalibrationLearningContent />
}

function CalibrationLearningContent() {
  const [data, setData] = useState<RadarData | null>(null)

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        const res = await fetch(`/api/radar?t=${Date.now()}`, { cache: "no-store" })
        if (!res.ok) return
        const payload = await res.json()
        if (active) setData(payload?.latest || null)
      } catch {
        // Keep the calibration panel hidden if the API is temporarily unavailable.
      }
    }
    load()
    const timer = setInterval(load, 60_000)
    return () => {
      active = false
      clearInterval(timer)
    }
  }, [])

  if (!data?.thresholdDriftReport) return null

  return (
    <div className="mx-auto w-full max-w-[1600px] px-4 pb-6 sm:px-6 lg:px-8 2xl:px-10">
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <CalibrationLearningPanel data={data} />
      </div>
    </div>
  )
}

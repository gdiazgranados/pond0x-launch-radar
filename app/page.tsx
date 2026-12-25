"use client"

import EcosystemNavigation from "../components/ecosystem-navigation"
import Link from "next/link"
import { IndicatorHelp } from "./components/radar/IndicatorHelp"
import { useEffect, useMemo, useState } from "react"
import { useRadarData } from "./hooks/useRadarData"
import { formatDate, snapshotIdDate } from "./lib/date"
import { RadarTimestamp } from "./components/radar/RadarTimestamp"
import type { RadarData } from "./types/radar"
import { SectionTitle } from "./components/radar/SectionTitle"
import { MetricCard } from "./components/radar/MetricCard"
import { HeartbeatPanel } from "./components/radar/HeartbeatPanel"
import { CheckInTape } from "./components/radar/CheckInTape"
import { HistoryPanel } from "./components/radar/HistoryPanel"
import { RecentAlerts } from "./components/radar/RecentAlerts"
import { TrendGraph } from "./components/radar/TrendGraph"
import { SentinelPanel } from "./components/radar/SentinelPanel"
import { ChainIntelligencePanel } from "./components/radar/ChainIntelligencePanel"
import { InfrastructureDriftPanel } from "./components/radar/InfrastructureDriftPanel"
import { PortalActivityPanel } from "./components/radar/PortalActivityPanel"
import { FeatureActivationPanel } from "./components/radar/FeatureActivationPanel"
import { MiningIntelligencePanel } from "./components/radar/MiningIntelligencePanel"

import { EvidencePanel } from "./components/radar/EvidencePanel"
import {
  clampPercent,
  getHeartbeatStatus,
  getLevelPalette,
  getSignalType,
  getLaunchProbability,
  probabilityClass,
  probabilityFromLevel,
  getTickerTone,
  buildNarrative,

} from "./lib/radar"

type RadarPattern =
  | string
  | {
      tag?: string
      confidence?: string
      reasons?: string[]
    }

function SnapshotTimestamp({ snapshotId, generatedAt }: { snapshotId?: string | null; generatedAt?: string | null }) {
  const date = snapshotIdDate(snapshotId) || generatedAt
  if (date) return <RadarTimestamp value={date} stacked />
  return <span className="text-sm [overflow-wrap:anywhere]">{snapshotId || "—"}</span>
}

function SignalTapeCard({ item }: { item: { id: string; time?: string; level: string; signalType: string; probability: string; label: string } }) {
  return (
    <div className="min-w-0 rounded-xl border border-white/10 bg-[#05080c] px-3 py-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-slate-300"><RadarTimestamp value={item.time} /></span>
        <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-slate-300">{item.label}</span>
      </div>
      <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className={`font-semibold ${getTickerTone(item.level)}`}>{item.level}</span>
        <span className="min-w-0 text-cyan-300 [overflow-wrap:anywhere]">{item.signalType}</span>
        <span className="text-slate-400">{item.probability}</span>
      </div>
    </div>
  )
}

function TrendBadge({
  trendDirection,
  trend,
}: {
  trendDirection?: string
  trend?: number
}) {
  const direction = trendDirection || "FLAT"
  const value = typeof trend === "number" ? trend : 0

  const tone =
    direction === "UP"
      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
      : direction === "DOWN"
        ? "border-red-500/30 bg-red-500/10 text-red-300"
        : "border-white/10 bg-white/5 text-slate-300"

  const arrow = direction === "UP" ? "↑" : direction === "DOWN" ? "↓" : "→"

  return (
    <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm ${tone}`}>
      <span>{arrow}</span>
      <span>{direction}</span>
      <span className="text-xs opacity-80">
        {value > 0 ? "+" : ""}
        {value}
      </span>
    </span>
  )
}

function Gauge({
  label,
  value,
  tone = "cyan",
}: {
  label: string
  value: number
  tone?: "cyan" | "yellow" | "emerald" | "orange"
}) {
  const barTone =
    tone === "yellow"
      ? "bg-yellow-400"
      : tone === "emerald"
        ? "bg-emerald-400"
        : tone === "orange"
          ? "bg-orange-400"
          : "bg-cyan-400"

  return (
    <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
      <div className="mb-2 flex items-center justify-between text-xs uppercase tracking-[0.22em] text-slate-500">
        <span>{label}<IndicatorHelp label={label} /></span>
        <span className="text-slate-300">{value}%</span>
      </div>
      <div className="h-3 w-full rounded-full bg-white/10">
        <div className={`h-3 rounded-full ${barTone}`} style={{ width: `${clampPercent(value)}%` }} />
      </div>
    </div>
  )
}

function getPriorityMode(data: RadarData | null) {
  const tags = data?.tags || []
  const level = String(data?.level || "LOW").toUpperCase()
  const activationProbability = Number(data?.activationProbability ?? 0)
  const isImminent = Boolean(data?.launchImminent) || tags.includes("LAUNCH_IMMINENT")
  const isPortalArmed = Boolean(data?.portalArmed) || tags.includes("PORTAL_ARMED")

  if (isImminent || level === "CRITICAL") {
    return {
      mode: "CRITICAL",
      mainBg: "bg-[#090203]",
      headerClass: "border-red-500/40 bg-red-950/20 shadow-[0_0_40px_rgba(255,0,0,0.12)]",
      bannerClass: "border-red-500/40 bg-red-900/25 text-red-200 shadow-[0_0_25px_rgba(255,0,0,0.12)]",
      title: "🚨 CRITICAL SIGNAL — ACTIVATION CONDITIONS MET",
    }
  }

  if (isPortalArmed) {
    return {
      mode: "PORTAL_ARMED",
      mainBg: "bg-[#120b05]",
      headerClass: "border-orange-500/30 bg-orange-900/10 shadow-[0_0_35px_rgba(255,140,0,0.10)]",
      bannerClass: "border-orange-500/30 bg-orange-900/20 text-orange-200 shadow-[0_0_20px_rgba(255,140,0,0.10)]",
      title: "🔥 PORTAL ARMED — HIGH-CONVICTION SETUP",
    }
  }

  if (level === "VERY HIGH" || activationProbability >= 70) {
    return {
      mode: "VERY_HIGH",
      mainBg: "bg-[#120b05]",
      headerClass: "border-orange-500/30 bg-orange-900/10 shadow-[0_0_35px_rgba(255,140,0,0.10)]",
      bannerClass: "border-orange-500/30 bg-orange-900/20 text-orange-200 shadow-[0_0_20px_rgba(255,140,0,0.10)]",
      title: "⚠️ VERY HIGH SIGNAL — ACTIVATION CONDITIONS BUILDING",
    }
  }

  if (level === "HIGH" || activationProbability >= 50) {
    return {
      mode: "HIGH",
      mainBg: "bg-[#111008]",
      headerClass: "border-yellow-500/20 bg-yellow-900/10 shadow-[0_0_30px_rgba(255,215,0,0.08)]",
      bannerClass: "border-yellow-500/25 bg-yellow-900/15 text-yellow-200 shadow-[0_0_16px_rgba(255,215,0,0.08)]",
      title: "📡 HIGH SIGNAL — ELEVATED MOVEMENT DETECTED",
    }
  }

  return {
    mode: "NORMAL",
    mainBg: "bg-[#020406]",
    headerClass: "border-white/10 bg-gradient-to-b from-[#071019] to-[#04070b]",
    bannerClass: "border-white/10 bg-white/5 text-slate-200",
    title: "",
  }
}

export default function Home() {
  const {
    data,
    infrastructureDrift,
    snapshotConsistency,
    history,
    alerts,
    loading,
    heartbeatData,
    chainIntelligence,
    chainBaseline,
    miningIntelligence,
    readFreshness,
    evidenceLedger,
    telegramDeliveryTest,
    evidenceDeliveryState,
    sentinelEvents,
  } = useRadarData()
  const latestEvent = sentinelEvents[0] ?? null
  const [now, setNow] = useState<number | null>(null)

  const cleanHistory = useMemo(() => {
    return Array.from(new Map(history.map((item) => [item.id, item])).values())
  }, [history])

  useEffect(() => {
    const clockInterval = setInterval(() => {
      setNow(Date.now())
    }, 1000)

    return () => clearInterval(clockInterval)
  }, [])

  // Preserve the producer assessment; the browser does not increase scores.
  const current = data

  const uiScore = useMemo(() => Number(current?.score ?? 0), [current])


  const uiScorePercent = useMemo(() => Number(current?.scorePercent ?? 0), [current])

  const uiMovement = useMemo(
    () => Number(current?.movementPercent ?? current?.movementPct ?? 0),
    [current]
  )

  const priorityMode = getPriorityMode(current)
  const isElevated = priorityMode.mode !== "NORMAL"
  const isPriorityView =
    priorityMode.mode === "PORTAL_ARMED" ||
    priorityMode.mode === "VERY_HIGH" ||
    priorityMode.mode === "CRITICAL"

  const palette = useMemo(() => getLevelPalette(current?.level), [current?.level])

  const signalType = useMemo(() => getSignalType(current), [current])

  const launchProbability = useMemo(() => getLaunchProbability(current), [current])

  const activationProbability = useMemo(
    () => Number(current?.activationProbability ?? 0),
    [current]
  )

  const narrative = useMemo(() => buildNarrative(current), [current])

  const effectiveFreshnessDate = useMemo(() => {
    const hb = heartbeatData?.lastSuccessAt || heartbeatData?.lastRunAt
    const hist = cleanHistory?.[0]?.generatedAt

    const hbTs = hb ? new Date(hb).getTime() : 0
    const histTs = hist ? new Date(hist).getTime() : 0

    if (!hbTs && !histTs) return undefined
    return new Date(Math.max(hbTs, histTs)).toISOString()
  }, [heartbeatData?.lastSuccessAt, heartbeatData?.lastRunAt, cleanHistory])

  const heartbeat = getHeartbeatStatus(
    effectiveFreshnessDate,
    heartbeatData?.scheduleMinutes || 5
  )

  const snapshotFreshness = getHeartbeatStatus(current?.generatedAt, heartbeatData?.scheduleMinutes || 60)

  const radarTrust = useMemo(() => {
  const heartbeatState = heartbeat.label

  if (snapshotConsistency?.status && snapshotConsistency.status !== "CONSISTENT") {
    return { label: "SNAPSHOT MISMATCH", description: "Radar files were published or fetched at different times.", detail: "Showing the newest valid full snapshot; treat mixed data as provisional.", dot: "bg-amber-400", text: "text-amber-400", badge: "border-amber-500/40 bg-amber-500/10 text-amber-300" }
  }

  if (snapshotFreshness.label !== "FRESH") {
    return { label: "SNAPSHOT " + snapshotFreshness.label, description: "The displayed snapshot does not meet its own freshness threshold.", detail: "A recent heartbeat alone cannot validate old indicators.", dot: "bg-amber-400", text: "text-amber-400", badge: "border-amber-500/40 bg-amber-500/10 text-amber-300" }
  }

  const webObservabilityState =
    current?.observability?.status || "UNKNOWN"

  const chainObservabilityState =
    chainIntelligence?.chainObservability?.status || "UNKNOWN"

  if (
    webObservabilityState === "BLIND_SPOT" ||
    chainObservabilityState === "BLIND_SPOT"
  ) {
    return {
      label: "UNTRUSTED",
      description: "Monitoring visibility is impaired.",
      detail:
        "Absence of signals cannot be trusted while any monitoring surface has a blind spot.",
      dot: "bg-red-500",
      text: "text-red-400",
      badge:
        "border-red-500/40 bg-red-500/10 text-red-300",
    }
  }

  if (heartbeatState === "STALE") {
    return {
      label: "STALE DATA",
      description: "Radar data is no longer fresh.",
      detail: "Wait for a successful monitoring sweep.",
      dot: "bg-red-500",
      text: "text-red-400",
      badge:
        "border-red-500/40 bg-red-500/10 text-red-300",
    }
  }

  if (heartbeatState === "LAGGING") {
    return {
      label: "LAGGING",
      description: "Monitoring is running behind schedule.",
      detail: "Interpret current signals with caution.",
      dot: "bg-amber-400",
      text: "text-amber-400",
      badge:
        "border-amber-500/40 bg-amber-500/10 text-amber-300",
    }
  }

  if (
    heartbeatState === "FRESH" &&
    (
      webObservabilityState === "DEGRADED" ||
      chainObservabilityState === "DEGRADED"
    )
  ) {
    return {
      label: "PARTIAL",
      description:
        "Radar is fresh but monitoring coverage is degraded.",
      detail:
        "Some web or on-chain visibility may be incomplete.",
      dot: "bg-amber-400",
      text: "text-amber-400",
      badge:
        "border-amber-500/40 bg-amber-500/10 text-amber-300",
    }
  }

  if (
    heartbeatState === "FRESH" &&
    webObservabilityState === "HEALTHY" &&
    chainObservabilityState === "HEALTHY"
  ) {
    return {
      label: "TRUSTED",
      description:
        "Radar data is fresh and both web and chain visibility are healthy.",
      detail:
        "Current signal absence can be interpreted normally.",
      dot: "bg-emerald-400",
      text: "text-emerald-400",
      badge:
        "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
    }
  }

  return {
    label: "UNKNOWN",
    description: "Radar trust cannot be established yet.",
    detail:
      "Waiting for complete web and on-chain monitoring telemetry.",
    dot: "bg-slate-500",
    text: "text-slate-400",
    badge:
      "border-slate-500/30 bg-slate-500/10 text-slate-300",
  }
}, [
  heartbeat.label,
  snapshotConsistency?.status,
  snapshotFreshness.label,
  current?.observability?.status,
  chainIntelligence?.chainObservability?.status,
])

  const previousPollAt = useMemo(() => {
    if (!effectiveFreshnessDate) return null
    const dt = new Date(effectiveFreshnessDate)
    return Number.isNaN(dt.getTime()) ? null : dt.toISOString()
  }, [effectiveFreshnessDate])

  const nextPollAt = useMemo(() => {
    const scheduleMinutes = Number(heartbeatData?.scheduleMinutes ?? 5)
    if (!effectiveFreshnessDate) return null

    const dt = new Date(effectiveFreshnessDate)
    if (Number.isNaN(dt.getTime())) return null

    return new Date(dt.getTime() + scheduleMinutes * 60 * 1000).toISOString()
  }, [effectiveFreshnessDate, heartbeatData?.scheduleMinutes])

  const nextSweepCountdown = useMemo(() => {
    if (!nextPollAt || now === null) return null

    const target = new Date(nextPollAt).getTime()
    if (Number.isNaN(target)) return null

    const diff = target - now
    if (diff <= 0) return "overdue"

    const totalSeconds = Math.floor(diff / 1000)
    const minutes = Math.floor(totalSeconds / 60)
    const seconds = totalSeconds % 60

    return `${minutes}m ${seconds}s`
  }, [nextPollAt, now])

  const recentHistory = useMemo(() => cleanHistory.slice(0, 12), [cleanHistory])
  const tapeHistory = useMemo(() => cleanHistory.slice(0, 5), [cleanHistory])
  const checkInHistory = useMemo(() => cleanHistory.slice(0, 8), [cleanHistory])

  const velocity = useMemo(() => {
    if (recentHistory.length < 2) return 0
    return Number(recentHistory[0]?.score ?? 0) - Number(recentHistory[1]?.score ?? 0)
  }, [recentHistory])

  const burstCount = useMemo(() => {
    if (now === null) return 0

    return cleanHistory.filter((item) => {
      const ts = new Date(item.generatedAt || 0).getTime()
      return Number.isFinite(ts) && now - ts <= 5 * 60 * 1000
    }).length
  }, [cleanHistory, now])

  const confidenceScore = useMemo(() => {
    const score = uiScorePercent
    const movement = uiMovement
    const trend = Number(current?.trend ?? 0)

    const raw = score * 0.6 + movement * 0.2 + trend * 2
    return Math.max(0, Math.min(100, Math.round(raw)))
  }, [uiScorePercent, uiMovement, current])

    const readinessState = useMemo(() => {
    const score = uiScorePercent
    const movement = uiMovement
    const trend = Number(current?.trend ?? 0)
    const tags = current?.tags || []
    const signals = current?.signals || []
    const portalArmed = Boolean(current?.portalArmed) || tags.includes("PORTAL_ARMED")
    const launchImminent = Boolean(current?.launchImminent) || tags.includes("LAUNCH_IMMINENT")

    const hasRewards =
      tags.includes("REWARDS") || signals.includes("reward") || signals.includes("claim")

    const hasWalletConnect =
      signals.includes("connect") &&
      (signals.includes("ethereum") || signals.includes("solana"))

    const confidence = Math.max(
      0,
      Math.min(100, Math.round(score * 0.6 + movement * 0.2 + trend * 2))
    )

    if (launchImminent) {
      return {
        label: "IMMINENT",
        tone: "text-red-300",
        badge: "border-red-500/30 bg-red-500/10 text-red-200",
        note: "activation conditions met",
      }
    }

    if (portalArmed) {
      return {
        label: "PORTAL ARMED",
        tone: "text-orange-300",
        badge: "border-orange-500/30 bg-orange-500/10 text-orange-200",
        note: "claim readiness + wallet/auth cluster detected",
      }
    }

    if (
      score >= 80 ||
      confidence >= 75 ||
      (hasRewards && hasWalletConnect && burstCount >= 2)
    ) {
      return {
        label: "ARMED",
        tone: "text-red-300",
        badge: "border-red-500/30 bg-red-500/10 text-red-200",
        note: "critical launch modules aligned",
      }
    }

    if (
      score >= 35 ||
      confidence >= 45 ||
      movement >= 10 ||
      trend >= 3 ||
      hasRewards ||
      hasWalletConnect
    ) {
      return {
        label: "BUILDING",
        tone: "text-yellow-300",
        badge: "border-yellow-500/30 bg-yellow-500/10 text-yellow-200",
        note: "stacking pre-launch conditions",
      }
    }

    return {
      label: "STANDBY",
      tone: "text-emerald-300",
      badge: "border-emerald-500/30 bg-emerald-500/10 text-emerald-200",
      note: "monitoring baseline activity",
    }
  }, [uiScorePercent, uiMovement, current, burstCount])

  const tickerItems = useMemo(() => {
    const latestItem = current
      ? [
          {
            id: `latest-${current.id ?? "current"}`,
            time: current.generatedAt,
            snapshotKey: `${current.id}-${current.generatedAt}`,
            level: current.level || "LOW",
            signalType: getSignalType(current),
            probability: getLaunchProbability(current),
            label: "LIVE",
          },
        ]
      : []

    const historyItems = tapeHistory.map((item) => ({
      id: `history-${item.id}-${item.generatedAt}`,
      time: item.generatedAt,
      snapshotKey: `${item.id}-${item.generatedAt}`,
      level: item.level || "LOW",
      signalType: getSignalType(item),
      probability: probabilityFromLevel(item.level),
      label: "HIST",
    }))

    // Legacy sends (including tests) belong only in the historical archive.
    const merged = [...latestItem, ...historyItems]

    const unique = merged.filter((item, index) => merged.findIndex(candidate => candidate.snapshotKey === item.snapshotKey) === index)

    return unique.slice(0, 10)
  }, [current, tapeHistory])

  const breakdown = current?.breakdown

  if (loading) {
    return (
      <main className="min-h-screen bg-[#020406] text-white">
        <div className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8 2xl:px-10">
          <div className="animate-pulse space-y-4">
            <div className="h-10 w-full max-w-72 rounded bg-white/10" />
            <div className="h-24 w-full rounded bg-white/5" />
            <div className="h-72 w-full rounded bg-white/5" />
            <div className="h-56 w-full rounded bg-white/5" />
          </div>
        </div>
      </main>
    )
  }

  return (
    <main
      className={`radar-dashboard min-h-screen overflow-x-hidden text-white transition-colors duration-500 ${priorityMode.mainBg}`}
    >
      <div className="mx-auto w-full max-w-[1600px] px-4 py-5 sm:px-6 lg:px-8 2xl:px-10">
        {isElevated && (
          <div
            className={`mb-4 rounded-2xl border px-4 py-3 transition-all duration-500 ${
              priorityMode.mode === "CRITICAL" ? "animate-pulse" : ""
            } ${priorityMode.bannerClass}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <div className="flex items-center gap-3">
                <span className="text-lg">
                  {priorityMode.mode === "CRITICAL"
                    ? "🚨"
                    : priorityMode.mode === "VERY_HIGH"
                      ? "⚠️"
                      : "📡"}
                </span>
                <span className="font-semibold">Legacy heuristic: {current?.level || "LOW"} — review recorded evidence</span>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span>Score {uiScore}</span>
                <span>Intensity {uiScorePercent}/100</span>
                <span>Trend {current?.trendDirection ?? "FLAT"}</span>
                <span>Timing estimate unverified</span>
                {(narrative?.context || []).map((item, i) => (
                  <span key={i} className="opacity-80">
                    {item}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        <header
          className={`mb-5 rounded-3xl border p-3 sm:p-5 transition-all duration-500 ${priorityMode.headerClass}`}
        >
          <nav aria-label="Radar navigation" className="mb-4 flex flex-wrap gap-2"><Link href="/" aria-current="page" className="inline-flex min-h-11 items-center rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-4 py-2 text-sm text-cyan-200">Dashboard</Link><Link href="/guide" className="inline-flex min-h-11 items-center rounded-xl border border-white/15 px-4 py-2 text-sm text-slate-200 hover:border-cyan-400 focus-visible:outline-2 focus-visible:outline-cyan-400">Guía / Q&amp;A</Link></nav>
          <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-[0.32em] text-cyan-400">
                Pond0x Signal Terminal
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-3">
                <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
                  Pond0x Launch Radar
                </h1>
                <span
                  className={`rounded-full border px-3 py-1 text-xs ${
                    palette.badge
                  } ${priorityMode.mode === "CRITICAL" ? "animate-pulse" : ""}`}
                >
                  {current?.level || "LOW"}
                </span>
                <TrendBadge trendDirection={current?.trendDirection} trend={current?.trend} />
                <span
                  className={`rounded-full border px-3 py-1 text-xs ${
                    priorityMode.mode === "CRITICAL"
                      ? "border-red-500/30 bg-red-500/10 text-red-200"
                      : "border-orange-500/30 bg-orange-500/10 text-orange-300"
                  }`}
                >
                  Timing estimate unverified
                </span>
              </div>

              <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-400">
                Compact cockpit for frontend movement, launch indicators, reward flows,
                wallet patterns, alert state, and historical heuristics across Pond0x surfaces. Heuristics are not claim or launch confirmations.
              </p>

              <EcosystemNavigation current="radar" site="radar" />
              <nav aria-label="Dashboard sections" className="mt-2 flex flex-wrap gap-2">
                {[["evidence", "Evidence & alerts"], ["health", "Health"], ["portal", "Portal / miner"], ["activation", "Activation"], ["chain", "On-chain"], ["history", "History"]].map(([id, label]) => (
                  <a key={id} href={`#${id}`} className="inline-flex min-h-11 items-center rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-sm text-slate-300 hover:border-cyan-400/50 hover:text-cyan-200">{label}</a>
                ))}
              </nav>

              <div className="mt-4 grid gap-3 min-[360px]:grid-cols-2 lg:grid-cols-4">
                <MetricCard
                  label="Snapshot"
                  value={<SnapshotTimestamp snapshotId={current?.id} generatedAt={current?.generatedAt} />}
                  valueClassName="font-mono text-base sm:text-xl text-white leading-tight tracking-normal"
                />
                <MetricCard
                  label="Score"
                  value={uiScore}
                  subvalue={`intensity: ${uiScorePercent}/100`}
                  valueClassName={palette.text}
                />
                <MetricCard
                  label="Signal Type"
                  value={signalType}
                  valueClassName="text-cyan-300 text-lg sm:text-2xl leading-tight [overflow-wrap:anywhere]"
                />
                <MetricCard
                  label="Legacy heuristic signal"
                  value={
                    <div className="flex flex-col gap-2">
                      <span
                        className={`inline-flex w-fit rounded-full border px-3 py-1 text-base ${probabilityClass(
                          launchProbability
                        )}`}
                      >
                        {launchProbability}
                      </span>
                      <span className="text-xs text-slate-500">
                        level: {current?.level || "LOW"}
                      </span>
                    </div>
                  }
                />
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)_minmax(0,1.4fr)_minmax(0,0.85fr)] [&>*]:min-w-0">
              <div className="rounded-2xl border border-white/10 bg-black/30 p-4">
                <div className="text-[11px] uppercase tracking-[0.18em] text-slate-400">
                  Terminal State
                </div>
                <div className="mt-3 flex items-center gap-3">
                  <span className={`h-3 w-3 shrink-0 rounded-full ${palette.dot}`} />
                  <div className={`min-w-0 text-2xl font-semibold [overflow-wrap:anywhere] ${palette.text}`}>{palette.label}</div>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-400">
                  <span className={`rounded-full border px-2 py-0.5 text-xs ${palette.badge}`}>
                    {current?.level || "LOW"}
                  </span>
                  <span>{Math.min(100, uiScorePercent)}/100 intensity</span>
                  <span className="text-xs opacity-70">score: {uiScore}</span>
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/30 p-4">
                <div className="text-[11px] uppercase tracking-[0.18em] text-slate-400">
                  Observability
                </div>

                <div className="mt-3 flex items-center gap-3">
                  <span
                    className={`h-3 w-3 shrink-0 rounded-full ${
                      current?.observability?.status === "HEALTHY"
                        ? "bg-emerald-400"
                        : current?.observability?.status === "DEGRADED"
                          ? "bg-amber-400"
                          : current?.observability?.status === "BLIND_SPOT"
                            ? "bg-red-500"
                            : "bg-slate-500"
                    }`}
                  />

                  <div
                    className={`min-w-0 text-2xl font-semibold [overflow-wrap:anywhere] ${
                      current?.observability?.status === "HEALTHY"
                        ? "text-emerald-400"
                        : current?.observability?.status === "DEGRADED"
                          ? "text-amber-400"
                          : current?.observability?.status === "BLIND_SPOT"
                            ? "text-red-400"
                            : "text-slate-400"
                    }`}
                 >
                    {current?.observability?.status || "UNKNOWN"}
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-400">
                  <div>
                    <div className="text-slate-500">Navigation <IndicatorHelp label="Navigation" /></div>
                    <div className="mt-1 text-slate-200">
                      {current?.observability?.navigationOk ? "OK" : "FAILED"}
                    </div>
                  </div>

                  <div>
                    <div className="text-slate-500">Document <IndicatorHelp label="Document" /></div>
                    <div className="mt-1 text-slate-200">
                      {current?.observability?.documentCaptured ? "CAPTURED" : "MISSING"}
                    </div>
                  </div>

                  <div>
                    <div className="text-slate-500">First-party <IndicatorHelp label="First-party" /></div>
                    <div className="mt-1 text-slate-200">
                      {current?.observability?.firstPartyResponseCount ?? 0} responses
                    </div>
                  </div>

                  <div>
                    <div className="text-slate-500">First-party APIs <IndicatorHelp label="First-party APIs" /></div>
                    <div className="mt-1 text-slate-200">
                      {current?.observability?.firstPartyApiCount ?? 0}
                    </div>
                  </div>
                </div>

                {current?.observability?.blindSpot && (
                  <div className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                    Monitoring visibility impaired. Absence of signals cannot be trusted.
                  </div>
               )}

               {current?.observability?.degraded &&
                 !current?.observability?.blindSpot && (
                   <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
                     Monitoring coverage is degraded.
                   </div>
               )}
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/30 p-4">
              <div className="text-[11px] uppercase tracking-[0.18em] text-slate-400">
                Radar Trust
              </div>

              <div className="mt-3 flex items-center gap-3">
                <span
                  className={`h-3 w-3 shrink-0 rounded-full ${radarTrust.dot}`}
                />

                <div
                  className={`min-w-0 text-2xl font-semibold [overflow-wrap:anywhere] ${radarTrust.text}`}
                >
                  {radarTrust.label}
                </div>
              </div>

              <div className="mt-3 text-sm text-slate-300">
                {radarTrust.description}
              </div>

              <div className="mt-1 text-xs text-slate-500">
                {radarTrust.detail}
              </div>

              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                <span
                  className={`rounded-full border px-2 py-0.5 ${heartbeat.badge}`}
                >
                  Heartbeat {heartbeat.label}
                </span>

                <span
                  className={`rounded-full border px-2 py-0.5 ${radarTrust.badge}`}
                >
                  Web {current?.observability?.status || "UNKNOWN"}
                </span>

                <span
                  className={`rounded-full border px-2 py-0.5 ${radarTrust.badge}`}
                >
                  Chain{" "}
                  {chainIntelligence?.chainObservability?.status || "UNKNOWN"}
                </span>
              </div>
            </div>
              <div className="rounded-2xl border border-orange-500/20 bg-orange-500/[0.05] p-4">
                <div className="text-[11px] uppercase tracking-[0.24em] text-orange-300">
                  Activation heuristic
                </div>
                <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <div className="text-2xl font-bold text-white">{activationProbability}%</div>
                  <div className="text-xs text-slate-400">
                    heuristic score, not a calibrated probability
                  </div>
                </div>
                <div className="mt-3 h-2 w-full rounded-full bg-white/10">
                  <div
                    className="h-2 rounded-full bg-orange-400"
                    style={{ width: `${clampPercent(activationProbability)}%` }}
                  />
                </div>
              </div>
            </div>

          <div className="mt-4 rounded-2xl border border-white/10 bg-black/20 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div className="text-[11px] font-semibold uppercase tracking-[0.28em] text-slate-500">
                Signal Tape
              </div>
              <div className="text-[11px] uppercase tracking-[0.16em] text-slate-400">
                compact live feed
              </div>
            </div>

            {tickerItems.length > 0 ? (
              <>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {tickerItems.slice(0, 3).map(item => <SignalTapeCard key={item.id} item={item} />)}
                </div>
                {tickerItems.length > 3 && (
                  <details className="mt-3">
                    <summary className="w-fit cursor-pointer rounded-md py-2 text-sm font-medium text-cyan-300">Show {tickerItems.length - 3} older readings</summary>
                    <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {tickerItems.slice(3).map(item => <SignalTapeCard key={item.id} item={item} />)}
                    </div>
                  </details>
                )}
              </>
            ) : <div className="text-sm text-slate-400">No tape items yet.</div>}
          </div>
        </header>

        <div id="evidence" className="mb-5 min-w-0 scroll-mt-4">
          <EvidencePanel freshness={readFreshness} ledger={evidenceLedger} delivery={evidenceDeliveryState} test={telegramDeliveryTest} />
        </div>

        <section id="health" aria-label="Monitoring health" className="mb-5 grid min-w-0 scroll-mt-4 gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] [&>*]:min-w-0">
          <HeartbeatPanel
            heartbeat={heartbeat}
            nextPollAt={nextPollAt}
            previousPollAt={previousPollAt}
            nextSweepCountdown={nextSweepCountdown}
            source={heartbeatData?.source}
            freshnessDate={effectiveFreshnessDate}
          />
          <CheckInTape
            items={checkInHistory.map((item) => ({
              id: `${item.id}-${item.generatedAt}`,
              time: item.generatedAt,
              full: item.generatedAt,
              status: item.observability?.status || "UNKNOWN",
            }))}
          />
        </section>

        <section className="flex min-w-0 flex-col gap-5 [&>*]:min-w-0">
          {isPriorityView && (
            <div className="grid gap-5 xl:grid-cols-12">
              <div className="rounded-3xl border border-orange-500/30 bg-orange-500/10 p-4 sm:p-5 xl:col-span-8">
                <SectionTitle title="Priority Readout" subtitle="Immediate signal interpretation" />

                <div className="grid gap-4 lg:grid-cols-2">
                  <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                    <div className="text-[11px] uppercase tracking-[0.24em] text-slate-500">
                      Insight
                    </div>
                    <div className="mt-2 text-lg font-bold text-white">
                      {current?.insight || "No insight"}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                    <div className="text-[11px] uppercase tracking-[0.24em] text-slate-500">
                      Why it matters
                    </div>
                    <div className="mt-2 text-sm leading-6 text-white">
                      {current?.whyItMatters || "No escalation context available."}
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-3xl border border-orange-500/20 bg-orange-500/[0.05] p-4 sm:p-5 xl:col-span-4">
                <SectionTitle
                  title="Pattern Highlights"
                  subtitle="Key signals driving activation"
                />

                <div className="flex flex-wrap gap-3">
                  {(current?.patterns || []).slice(0, 4).map((p: RadarPattern, i: number) => {
                    const label = typeof p === "string" ? p : p?.tag || "UNKNOWN"
                    return (
                      <span
                        key={i}
                        className="rounded-full border border-orange-500/30 bg-orange-500/10 px-3 py-1 text-sm text-orange-300"
                      >
                        {label}
                      </span>
                    )
                  })}
                </div>
              </div>
            </div>
          )}

          <div className="rounded-3xl border border-white/10 bg-[#05070a] p-4 sm:p-5">
            <SectionTitle
              title="Flight Instruments"
              subtitle="Core radar metrics"
              right={
                <span className="rounded-full border border-cyan-500/20 bg-cyan-500/10 px-3 py-1 text-xs font-medium text-cyan-300">
                  LIVE SNAPSHOT
                </span>
              }
            />

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <MetricCard label="Total Files" value={current?.totalFiles ?? 0} />
              <MetricCard
                label="Added"
                value={current?.added ?? 0}
                subvalue={`${current?.addedPercent ?? current?.addedPct ?? 0}% of surface`}
                valueClassName="text-cyan-300"
              />
              <MetricCard
                label="Changed"
                value={current?.changed ?? 0}
                subvalue={`${current?.changedPercent ?? current?.changedPct ?? 0}% of surface`}
                valueClassName="text-yellow-300"
              />
              <MetricCard
                label="Movement"
                value={`${uiMovement}%`}
                subvalue={`raw: ${current?.movementPct ?? 0}%`}
                valueClassName="text-emerald-300"
              />
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <Gauge label="Radar Score" value={uiScorePercent} />
              <Gauge label="Activation heuristic" value={activationProbability} tone="orange" />
              <Gauge
                label="Changed %"
                value={Number(current?.changedPercent ?? current?.changedPct ?? 0)}
                tone="yellow"
              />
              <Gauge label="Movement %" value={uiMovement} tone="emerald" />
            </div>
            {current?.buildCalibration && <div className="mt-3 rounded-xl border border-white/10 p-3 text-xs text-slate-300">
              <p className="font-medium text-cyan-200">Build Intelligence · {current.buildCalibration.mode.replaceAll("_"," ")}</p>
              <p className="mt-1">Raw asset changes: {current.buildCalibration.rawChangedFileCount} · first-party JS changes: {current.buildCalibration.firstPartyScriptChanges} · scoring movement: {current.buildCalibration.scoringMovementPct.toFixed(2)}%</p>
              <p className="mt-1">Novel activation vocabulary: {current.buildCalibration.novelKeywords.length ? current.buildCalibration.novelKeywords.join(", ") : "None"} · existing or unverified terms excluded: {current.buildCalibration.excludedKeywordCount}</p>
              <p className="mt-1 text-slate-400">Physical build movement remains visible; it is not proof of activation.</p>
            </div>}
            <p className="mt-2 text-xs text-slate-400">Radar Score is normalized activity intensity ({Number(current?.rawScore ?? current?.score ?? 0).toFixed(2)} raw points), not a probability of launch or claim activation.</p>
          </div>

          <div id="portal" className="min-w-0 scroll-mt-4"><InfrastructureDriftPanel report={infrastructureDrift} now={now} /></div>
          <PortalActivityPanel activity={current?.portalActivity} />
          <div id="activation" className="min-w-0 scroll-mt-4"><FeatureActivationPanel data={current} /></div>

          <div className="rounded-3xl border border-white/10 bg-[#05070a] p-4 sm:p-5">
            <SectionTitle
              title="API Response Drift"
              subtitle="Structural changes detected in first-party API responses"
              right={
                <span
                  className={`rounded-full border px-3 py-1 text-xs font-medium ${
                    current?.discovery?.apiResponseDrift?.detected
                      ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
                      : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  }`}
                >
                  {current?.discovery?.apiResponseDrift?.detected
                    ? "DRIFT DETECTED"
                    : "STABLE"}
                </span>
              }
            />

            {current?.discovery?.apiResponseDrift?.detected ? (
              <div className="space-y-3">
                {current.discovery.apiResponseDrift.changedRoutes?.map(
                  (drift, index) => (
                    <div
                      key={`${drift.route || "unknown"}-${index}`}
                      className="rounded-2xl border border-amber-500/20 bg-amber-500/[0.05] p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0 font-mono text-sm text-amber-200 [overflow-wrap:anywhere]">
                          {drift.route || "Unknown API route"}
                        </div>

                        <div className="text-xs text-slate-500">
                          size Δ {drift.sizeDelta ?? 0}
                        </div>
                      </div>

                      {drift.classification && (
                        <div className="mt-2 text-xs text-slate-300">
                          {drift.classification === "FUNCTIONAL_API_TRANSITION" ? "Functional API transition (matched read-only request)" : "HTTP response change — function not verified"}
                          {" · "}{drift.previousStatus ?? "?"} → {drift.currentStatus ?? "?"}
                          {drift.rpcMethod ? " · " + drift.rpcMethod : ""}
                          {" · "}{drift.requestComparable ? "Comparable request" : "Request comparability unverified"}
                          {" · Score-neutral; claims and payouts not confirmed"}
                        </div>
                      )}

                      {!!drift.addedPaths?.length && (
                        <div className="mt-3">
                          <div className="mb-2 text-[11px] uppercase tracking-[0.2em] text-emerald-400">
                            Added schema paths
                          </div>

                          <div className="flex flex-wrap gap-2">
                            {drift.addedPaths.map((path) => (
                              <span
                                key={`added-${path}`}
                                className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2 py-1 font-mono text-xs text-emerald-300"
                              >
                                + {path}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {!!drift.removedPaths?.length && (
                        <div className="mt-3">
                          <div className="mb-2 text-[11px] uppercase tracking-[0.2em] text-red-400">
                            Removed schema paths
                          </div>

                          <div className="flex flex-wrap gap-2">
                            {drift.removedPaths.map((path) => (
                              <span
                                key={`removed-${path}`}
                                className="rounded-full border border-red-500/20 bg-red-500/10 px-2 py-1 font-mono text-xs text-red-300"
                              >
                                − {path}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )
                )}
              </div>
            ) : (
              <div className="rounded-2xl border border-emerald-500/10 bg-emerald-500/[0.03] p-4">
                <div className="flex items-center gap-3">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />

                  <div>
                    <div className="text-sm font-medium text-slate-200">
                      No structural API changes detected
                    </div>

                    <div className="mt-1 text-xs text-slate-500">
                      First-party API response schemas match the previous monitoring baseline.
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="rounded-3xl border border-white/10 bg-[#05070a] p-4 sm:p-5">
            <SectionTitle
              title="Evidence Correlation"
              subtitle="Fresh evidence correlated across independent monitoring domains"
              right={
                <span
                  className={`rounded-full border px-3 py-1 text-xs font-medium ${
                    current?.evidenceCorrelation?.classification === "STRONG"
                      ? "border-red-500/30 bg-red-500/10 text-red-300"
                      : current?.evidenceCorrelation?.classification === "MULTI_SURFACE"
                        ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
                        : current?.evidenceCorrelation?.classification === "ISOLATED"
                          ? "border-cyan-500/30 bg-cyan-500/10 text-cyan-300"
                          : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  }`}
                >
                  {current?.evidenceCorrelation?.classification || "NONE"}
                </span>
              }
            />

            <div className="grid gap-4 lg:grid-cols-[0.7fr_1.3fr]">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-white/10 bg-black/25 p-4">
                  <div className="text-[11px] uppercase tracking-[0.22em] text-slate-500">
                    Evidence
                  </div>
                  <div className="mt-2 text-3xl font-semibold text-white">
                    {current?.evidenceCorrelation?.evidenceCount ?? 0}
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-black/25 p-4">
                  <div className="text-[11px] uppercase tracking-[0.22em] text-slate-500">
                    Domains
                  </div>
                  <div className="mt-2 text-3xl font-semibold text-white">
                    {current?.evidenceCorrelation?.domainCount ?? 0}
                  </div>
                </div>
              </div>

              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
                {[
                  ["API", current?.evidenceCorrelation?.domains?.api],
                  ["Backend", current?.evidenceCorrelation?.domains?.backend],
                  ["Semantic", current?.evidenceCorrelation?.domains?.semantic],
                  ["Web Surface", current?.evidenceCorrelation?.domains?.webSurface],
                  ["On-chain", current?.evidenceCorrelation?.domains?.onchain],
                ].map(([label, active]) => (
                  <div
                    key={String(label)}
                    className="rounded-xl border border-white/10 bg-black/25 px-3 py-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-slate-400">{String(label)}</span>
                      <span
                        className={`h-2.5 w-2.5 rounded-full ${
                          active ? "bg-emerald-400" : "bg-slate-600"
                        }`}
                      />
                    </div>

                    <div
                      className={`mt-2 text-xs font-medium ${
                        active ? "text-emerald-300" : "text-slate-600"
                      }`}
                    >
                      {active ? "ACTIVE" : "OFF"}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="rounded-3xl border border-white/10 bg-[#05070a] p-4 sm:p-5">
            <SectionTitle
              title="Temporal Correlation"
              subtitle="Evidence timing across the rolling historical window"
              right={
                <span
                  className={`rounded-full border px-3 py-1 text-xs font-medium ${
                    current?.temporalCorrelation?.classification === "TIGHT_CLUSTER"
                      ? "border-red-500/30 bg-red-500/10 text-red-300"
                      : current?.temporalCorrelation?.classification === "CLUSTERED"
                        ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
                        : current?.temporalCorrelation?.classification === "LOOSE"
                          ? "border-cyan-500/30 bg-cyan-500/10 text-cyan-300"
                          : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  }`}
                >
                  {current?.temporalCorrelation?.classification || "NONE"}
                </span>
              }
            />

            <div className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-2xl border border-white/10 bg-black/25 p-4">
                  <div className="text-[11px] uppercase tracking-[0.22em] text-slate-500">Window <IndicatorHelp label="Window" /></div>
                  <div className="mt-2 text-2xl font-semibold text-white">
                    {current?.temporalCorrelation?.windowMinutes ?? 60} min
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-black/25 p-4">
                  <div className="text-[11px] uppercase tracking-[0.22em] text-slate-500">Domains <IndicatorHelp label="Domains" /></div>
                  <div className="mt-2 text-2xl font-semibold text-white">
                    {current?.temporalCorrelation?.domainCount ?? 0}
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-black/25 p-4">
                  <div className="text-[11px] uppercase tracking-[0.22em] text-slate-500">Span <IndicatorHelp label="Span" /></div>
                  <div className="mt-2 text-2xl font-semibold text-white">
                    {current?.temporalCorrelation?.spanMinutes == null
                      ? "--"
                      : `${current.temporalCorrelation.spanMinutes} min`}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/25 p-4">
                <div className="text-[11px] uppercase tracking-[0.22em] text-slate-500">Sequence <IndicatorHelp label="Sequence" /></div>

                {current?.temporalCorrelation?.sequence?.length ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {current.temporalCorrelation.sequence.map((domain, index) => (
                      <div
                        key={`${domain}-${index}`}
                        className="flex items-center gap-2"
                      >
                        <span className="rounded-full border border-cyan-500/20 bg-cyan-500/10 px-3 py-1 font-mono text-xs text-cyan-300">
                          {domain}
                        </span>

                        {index < current.temporalCorrelation!.sequence!.length - 1 && (
                          <span className="text-slate-600">-&gt;</span>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="mt-3 text-sm text-slate-500">
                    No correlated temporal sequence detected.
                  </div>
                )}
              </div>
            </div>
          </div>
          {!isPriorityView && (
            <div className="grid gap-5 xl:grid-cols-2">
              <div className="rounded-3xl border border-white/10 bg-[#05070a] p-4 sm:p-5">
                <SectionTitle title="Signals & Tags" subtitle="Semantic surface scan" />

                {current?.signals?.length ? (
                  <div className="flex flex-wrap gap-2">
                    {current.signals.map((signal: string) => (
                      <span
                        key={signal}
                        className="rounded-full border border-cyan-500/20 bg-cyan-500/10 px-3 py-1 text-sm text-cyan-300"
                      >
                        {signal}
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-white/10 bg-black/20 p-4 text-sm text-slate-500">
                    No signals detected.
                  </div>
                )}

                <div className="mt-5">
                  <div className="mb-2 text-[11px] uppercase tracking-[0.24em] text-slate-500">
                    Tags
                  </div>

                  {!!current?.tags?.length ? (
                    <div className="flex flex-wrap gap-2">
                      {current.tags.map((tag: string) => (
                        <span
                          key={tag}
                          className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-300"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <div className="text-sm text-slate-500">No tags assigned.</div>
                  )}
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                    <div className="text-[11px] uppercase tracking-[0.24em] text-slate-500">
                      Signal Type
                    </div>
                    <div className="mt-2 text-lg font-semibold text-cyan-300">{signalType}</div>
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                    <div className="text-[11px] uppercase tracking-[0.24em] text-slate-500">
                      Generated
                    </div>
                    <div className="mt-2 text-sm text-slate-300">{formatDate(current?.generatedAt)}</div>
                  </div>
                </div>
              </div>

              <div className="rounded-3xl border border-white/10 bg-[#05070a] p-4 sm:p-5">
                <SectionTitle
                  title="Executive Readout"
                  subtitle="Human-readable interpretation layer"
                  right={
                    <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-300">
                      Confidence {confidenceScore}%
                    </span>
                  }
                />

                <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                  <div className="text-[11px] uppercase tracking-[0.24em] text-slate-500">
                    Summary
                  </div>
                  <p className="mt-2 text-sm leading-7 text-slate-300">{current?.summary || "..."}</p>
                </div>

                <div className="mt-4 rounded-2xl border border-cyan-500/20 bg-cyan-500/[0.04] p-4">
                  <div className="text-[11px] uppercase tracking-[0.24em] text-cyan-300">
                    AI Insight
                  </div>
                  <div className="mt-2 text-lg font-bold leading-7 text-white">
                    {current?.insight || "No insight"}
                  </div>
                </div>

                <div className="mt-4 rounded-2xl border border-white/10 bg-black/20 p-4">
                  <div className="text-[11px] uppercase tracking-[0.24em] text-slate-500">
                    Reading
                  </div>
                  <p className="mt-2 text-sm leading-7 text-slate-400">{current?.note || "..."}</p>
                </div>
              </div>
            </div>
          )}

          <div id="history" className="min-w-0 scroll-mt-4">
            <HistoryPanel history={recentHistory} />
          </div>

          <div className="rounded-3xl border border-white/10 bg-[#05070a] p-4 sm:p-5">
            <SectionTitle title="Operational Intelligence" subtitle="Live operational side instruments" />

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                <div className="text-[11px] uppercase tracking-[0.24em] text-slate-500">
                  Terminal Status
                </div>
                <div className="mt-2 text-lg font-semibold text-white">{palette.label}</div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                <div className="text-[11px] uppercase tracking-[0.24em] text-slate-500">
                  Legacy heuristic state
                </div>
                <div className={`mt-2 text-lg font-semibold ${readinessState.tone}`}>
                  {readinessState.label}
                </div>
                <div className="mt-1 text-xs text-slate-400">{readinessState.note}</div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                <div className="text-[11px] uppercase tracking-[0.24em] text-slate-500">
                  Pattern Boost
                </div>
                <div className="mt-2 text-2xl font-semibold text-orange-300">
                  {breakdown?.patternBoost ?? 0}
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                <div className="text-[11px] uppercase tracking-[0.24em] text-slate-500">
                  Confidence
                </div>
                <div className="mt-2 text-2xl font-semibold text-emerald-300">{confidenceScore}%</div>
                <div className="mt-1 text-xs text-slate-400">weighted launch confidence</div>
              </div>

              <div className="sm:col-span-2 xl:col-span-2">
                <p className="text-sm text-slate-400">Legacy heuristic context only. Notification decisions and transaction evidence are shown in Evidence &amp; Telegram.</p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/20 p-4 sm:col-span-2 xl:col-span-2">
                <div className="text-[11px] uppercase tracking-[0.24em] text-slate-500">
                  Why This Matters
                </div>
                <div className="mt-2 text-sm leading-6 text-white">
                  {current?.whyItMatters || "No escalation context available yet."}
                </div>
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
              <div className="text-[11px] uppercase tracking-[0.24em] text-slate-500">Velocity <IndicatorHelp label="Velocity" /></div>
              <div className="mt-2 text-2xl font-semibold text-cyan-300">
                {velocity > 0 ? `+${velocity}` : velocity}
              </div>
              <div className="mt-1 text-xs text-slate-400">score change vs previous sweep</div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
              <div className="text-[11px] uppercase tracking-[0.24em] text-slate-500">Burst / 5m <IndicatorHelp label="Burst / 5m" /></div>
              <div className="mt-2 text-2xl font-semibold text-orange-300">{burstCount}</div>
              <div className="mt-1 text-xs text-slate-400">recent events in last 5 minutes</div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
              <div className="text-[11px] uppercase tracking-[0.24em] text-slate-500">Confidence <IndicatorHelp label="Confidence" /></div>
              <div className="mt-2 text-2xl font-semibold text-emerald-300">{confidenceScore}%</div>
              <div className="mt-1 text-xs text-slate-400">weighted launch confidence</div>
            </div>
          </div>

          <div className="min-w-0">
            <TrendGraph values={recentHistory.map((h) => h.score)} />
          </div>

          <div className="min-w-0">
            <RecentAlerts alerts={alerts} />
          </div>

          <div id="chain" className="min-w-0 scroll-mt-4">
            {!chainIntelligence && <section className="mb-5 rounded-2xl border border-white/10 bg-[#05070a] p-4"><h2 className="text-lg font-semibold">On-chain intelligence</h2><p className="mt-2 text-sm text-slate-400">Awaiting chain coverage. Missing data does not mean zero activity.</p></section>}
            <ChainIntelligencePanel
              chain={chainIntelligence}
              baseline={chainBaseline}
            />

            <MiningIntelligencePanel mining={miningIntelligence} />
          </div>

          <div className="min-w-0">
            <SentinelPanel event={latestEvent} />
          </div>
        </section>
      </div>
    </main>
  )
}




function parseValidDate(value?: string | null) {
  if (!value) return null

  const dt = new Date(value)
  if (Number.isNaN(dt.getTime())) return null

  return dt
}

// Radar and its scheduler use one explicit display zone so readings are comparable.
export const RADAR_TIME_ZONE = "America/Mexico_City"
export const RADAR_TIME_LABEL = "CDMX"

const radarFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: RADAR_TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
})

export function radarDateParts(value?: string | null) {
  const dt = parseValidDate(value)
  if (!dt) return null

  const parts = Object.fromEntries(radarFormatter.formatToParts(dt).map(part => [part.type, part.value]))
  return {
    date: `${parts.day}/${parts.month}/${parts.year}`,
    time: `${parts.hour}:${parts.minute}:${parts.second}`,
    iso: dt.toISOString(),
  }
}

export function formatDate(value?: string | null) {
  const parts = radarDateParts(value)
  return parts ? `${parts.date} · ${parts.time} ${RADAR_TIME_LABEL}` : "—"
}

export function shortTime(value?: string | null) {
  return radarDateParts(value)?.time ?? "—"
}

export function snapshotIdDate(snapshotId?: string | null) {
  if (!snapshotId) return null
  const compact = snapshotId.match(/^(\d{4}-\d{2}-\d{2})_(\d{2})(\d{2})(\d{2})$/)
  if (compact) return `${compact[1]}T${compact[2]}:${compact[3]}:${compact[4]}Z`
  const full = snapshotId.match(/^\d{4}-\d{2}-\d{2}_\d{6}__(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z)$/)
  return full?.[1] ?? null
}

export function minutesSince(dateString?: string | null) {
  const dt = parseValidDate(dateString)
  if (!dt) return null

  const diffMs = Date.now() - dt.getTime()
  if (diffMs <= 0) return 0

  return Math.floor(diffMs / 60000)
}

export function formatRelativeMinutes(dateString?: string | null) {
  const mins = minutesSince(dateString)
  if (mins === null) return "unknown"

  if (mins < 1) return "just now"
  if (mins === 1) return "1 min ago"
  if (mins < 60) return `${mins} min ago`

  const hours = Math.floor(mins / 60)
  const remaining = mins % 60

  if (remaining === 0) {
    return hours === 1 ? "1h ago" : `${hours}h ago`
  }

  return `${hours}h ${remaining}m ago`
}
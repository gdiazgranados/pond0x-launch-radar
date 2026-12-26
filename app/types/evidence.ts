import type { BoostTransition } from "./radar"

export type EvidenceEvent = {
  id: string
  kind: string
  observedAt: string
  interval: { startAt: string; endAt: string }
  context: { chainStatus: string; webStatus: string; claimsAvailable: string; coObserved?: boolean; correlation?: string }
  evidence: {
    transfers?: { id: string; kind: string; signature: string; from: string; to: string; mint: string; amount: number; occurredAt: string; explorerUrl: string }[]
    changes?: { kind: string; target: string; before: string | number | boolean; after: string | number | boolean }[]
    issues?: string[]
    boostTransitions?: BoostTransition[]
    scoreNeutral?: boolean
  }
  decision: { eligible: boolean; reason: string; ruleVersion: string }
  delivery: { status: string; sentAt: string | null }
  detailPath: string
  message: string
}
export type EvidenceLedger = {
  version: number
  mode: string
  generatedAt: string
  context: EvidenceEvent["context"]
  issues: string[]
  events: EvidenceEvent[]
}

export type TelegramDeliveryTest = { version:number; status:string; sentAt?:string; checkedAt?:string }
export type EvidenceDeliveryRecord = {id:string;level:string;status:string;kind:string;observedAt:string;updatedAt:string;sentAt?:string;message?:string}
export type EvidenceDeliveryState = {version:number;mode:string;enabledAt:string;checkedAt:string;records:EvidenceDeliveryRecord[]}

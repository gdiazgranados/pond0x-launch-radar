export type RadarLevel = "LOW" | "MEDIUM" | "HIGH" | "VERY HIGH" | "CRITICAL"

export type RadarProbability =
  | "STANDBY"
  | "LOW"
  | "MEDIUM"
  | "HIGH"
  | "VERY HIGH"
  | "CRITICAL"

export type TrendDirection = "UP" | "DOWN" | "FLAT"

export type RadarPattern = {
  tag?: string
  boost?: number
  confidence?: string
  reasons?: string[]
}

export type RadarBreakdownBucket = {
  raw?: number
  weighted?: number
  hits?: string[]
}

export type RadarBreakdown = {
  frontend?: RadarBreakdownBucket
  infra?: RadarBreakdownBucket
  rewards?: RadarBreakdownBucket
  behavior?: RadarBreakdownBucket
  onchain?: {
    raw?: number
    hits?: string[]
  }
  patternBoost?: number
  weightedBoost?: number
  discoveryApiCount?: number
  discoveryKeywordCount?: number
  backendSignalCount?: number
}

export type AdvancedSignals = {
  frontend?: string[]
  infra?: string[]
  rewards?: string[]
  behavior?: string[]
  onchain?: string[]

  frontendScore?: number
  infraScore?: number
  rewardsScore?: number
  behaviorScore?: number
  onchainScore?: number

  movementPct?: number
  recentChangesCount?: number

  hasWalletStrings?: boolean
  hasConnectUI?: boolean
  hasDisabledState?: boolean
  hasRewardLogic?: boolean
  hasOnchainMovement?: boolean
  hasNewChunks?: boolean
  hasVisibleCTAChange?: boolean

  hasAccountApi?: boolean
  hasActiveSignal?: boolean
  hasActiveTrue?: boolean
  hasApiSurface?: boolean
  hasAuthApi?: boolean
  hasAuthSignals?: boolean
  hasCanClaimTrue?: boolean
  hasClaimApi?: boolean
  hasClaimSignal?: boolean
  hasEligibilitySignal?: boolean
  hasEligibleTrue?: boolean
  hasEnabledState?: boolean
  hasEnabledTrue?: boolean
  hasRewardActivation?: boolean
  hasRewardApi?: boolean
  hasRewardsArray?: boolean
}

export type DiscoveryMeta = {
  checkedAt?: string
  sourceSnapshotId?: string
  snapshotDir?: string
  newUnknownChange?: boolean
  keyFunctionCandidate?: string | null
  newLabels?: string[]
  newRoutes?: string[]
  newApiRoutes?: string[]
  newKeywords?: string[]
  criticalKeywords?: string[]

  newCapturedApiSuccessRoutes?: string[]
  apiResponseDrift?: {
    scoreNeutral?: boolean
    previousSnapshotId?: string | null
    detected?: boolean
    changedRouteCount?: number
    changedRoutes?: Array<{
      route?: string
      previousStatus?: number | null
      currentStatus?: number | null
      classification?: string
      requestComparable?: boolean
      rpcMethod?: string | null
      previousResponseClass?: string
      currentResponseClass?: string
      previousFingerprint?: string | null
      currentFingerprint?: string | null
      previousSize?: number
      currentSize?: number
      sizeDelta?: number
      addedPaths?: string[]
      removedPaths?: string[]
    }>
  }

  [key: string]: unknown
}

export type CalibrationProfileMetrics = {
  signalCount?: number
  falseSignalCount?: number
  precision?: number | null
  recall?: number | null
  falseSignalRate?: number | null
  medianLeadMinutes?: number | null
}

export type ThresholdDriftReport = {
  exactSweepCount?: number
  recommendation?: string
  groundTruth?: {
    coveredByExactArchive?: number
  }
  readiness?: {
    minExactSweepsForTuning?: number
    minCoveredEventsForTuning?: number
    readyForThresholdReview?: boolean
  }
  profiles?: Record<string, { metrics?: CalibrationProfileMetrics }>
}

export type ClearIntelligence = {
  generatedAt?: string
  status?: string
  tokens?: {
    paper?: { mint?: string; supply?: number }
    ccpu?: { mint?: string; supply?: number; reserveBalance?: number }
  }
  accounting?: {
    vaultUsdc?: number
    backingStatus?: string
  }
  routes?: {
    portalPaper?: string
    usdcToPaper?: string
    paperToUsdc?: string
    usdcToCcpu?: string
    ccpuToUsdc?: string
    quotes?: Record<string, unknown>
    portalObservation?: { input?: string; output?: string }
  }
  activity?: {
    issuanceEvents?: unknown[]
  }
  capabilities?: Array<{ id: string; label?: string; state?: string }>
  evidence?: Array<{ type?: string; label?: string; source?: string; url: string }>
}

export type ActivationTimelineEvent = {
  id?: string
  type?: string
  domain?: string
  subject?: string
  detail?: string
  seenAt?: string
  confidence?: number
}

export type FeatureActivationBundleDiff = {
  comparable?: boolean
  addedBundles?: unknown[]
  removedBundles?: unknown[]
  changedBundles?: Array<{ currentSha256?: string | null }>
  addedApiRoutes?: string[]
  removedApiRoutes?: string[]
  addedRoutes?: string[]
  addedKeywords?: string[]
  addedFlags?: string[]
}

export type ActivationTimeline = {
  classification?: string
  score?: number
  caution?: string
  evidenceConfidence?: {
    level?: string
    score?: number
    highConfidenceCount?: number
    methodology?: string
    strongestEvidence?: ActivationTimelineEvent[]
  }
  flagHistory?: { observed?: number; transitionsThisSweep?: number }
  recent?: { domainCount?: number; events?: ActivationTimelineEvent[] }
  newEvents?: ActivationTimelineEvent[]
}

export type ActivationDecision = {
  state?: string
  decisionStrength?: number
  reasons?: string[]
  interpretation?: string
  caution?: string
  scores?: {
    semanticChange?: number
    correlation?: number
    evidenceConfidence?: number
    activationTimeline?: number
  }
}

export type ChainRecipient = {
  wallet?: string
  frequencyClass?: string
  totalWPOND?: number
  transferCount?: number
  firstSeenAt?: string
  lastSeenAt?: string
  lastSignature?: string
}

export type ChainMetricWindow = {
  rewardTransfers?: number
  rewards?: number
  transfers?: number
  uniqueRecipients?: number
  wpondDistributed?: number
}

export type ChainIntelligence = {
  activityState?: string
  version?: string
  fundingDetected?: boolean
  chainConfirmationScore?: number
  chainObservability?: { status?: string }
  cycleAnalytics?: {
    automationConfidence?: number
    cadenceConfidence?: string
    claimAfterFundingProbabilityPct?: number
    cycleSignal?: string
    liveAutomationConfidence?: number
    medianFundingCadenceSeconds?: number
  }
  predictor?: {
    status?: string
    nextFundingExpectedAt?: string | null
    fundingWindowHalfWidthSeconds?: number
    expectedClaimWindowSeconds?: { start?: number; end?: number }
  }
  patternMatch?: {
    historicalPatternMatchPct?: number
    status?: string
    confidence?: string
    interpretation?: string
    components?: {
      cadenceSimilarityPct?: number
      rewardTransferDelaySimilarityPct?: number
      claimDelaySimilarityPct?: number
      predictorProximityPct?: number
    }
  }
  windows?: Record<string, ChainMetricWindow>
  distributorIntelligence?: {
    version?: string
    distributor?: string
    activityState?: string
    windows?: Record<string, ChainMetricWindow>
    recipientMix?: { totalRecipients?: number; newRecipients?: number; repeatRecipients?: number; frequentRecipients?: number }
    transferProfile?: { medianTransfer?: number; largestTransfer?: number; amountAnomalyCount?: number }
    bursts?: { count?: number; latest?: { transfers?: number; totalWPOND?: number } }
    velocity1h?: { volumeVelocityPct?: number; transferVelocityPct?: number }
    latestTransfer?: { time?: string }
    lastTransferAgeMinutes?: number | null
    coverage?: { sampleLimited?: boolean; analyzedTransferSample?: number; fetchedExternalClaims?: number; coverageComplete?: boolean }
  }
  recipientLedger?: {
    recipients?: ChainRecipient[]
    totalRecipients?: number
    totalTransfers?: number
    totalWPOND?: number
  }
}

export type HistoricalChainBaseline = {
  cyclesAnalyzed?: number
  correlatedCycles?: number
  correlationRatePct?: number
}

export type HealthStage = {
  status?: string
  detail?: string
  checkedAt?: string
}

export type SystemHealth = {
  overall?: string
  checkedAt?: string
  stages?: Record<string, HealthStage>
  run?: { source?: string | null; workflowRunNumber?: number | null }
}

export type TelegramHealth = {
  status?: string
  checkedAt?: string
  botReachable?: boolean
  chatReachable?: boolean
  lastSuccessfulAlertAt?: string | null
  lastSuccessfulChainAlertAt?: string | null
  lastError?: string | null
}

export type PortalActivity = {
  version: number
  snapshotId: string | null
  scoreNeutral: true
  activityOnly?: boolean
  uiState: "LOADING" | "LOADED" | "PRESENT" | "NOT_OBSERVED"
  apiState: "OBSERVED" | "HTTP_ERROR" | "INCOMPLETE" | "NOT_OBSERVED"
  httpStatus: number | null
  apiVersion: number | null
  asOf: string | null
  retentionHours: number | null
  maxItems?: number | null
  partial: boolean | null
  categoryBaselineEstablished: boolean
  knownCategoryKinds: string[]
  newlyObservedCategories: string[]
  categories: { kind: string; label: string | null; reportedCount: number | null; available: boolean | null }[]
  categoryDeltas: { kind: string; delta: number }[]
  telemetryHealth?: {state: string; consecutiveSweeps: number; comparableCounts: boolean; unavailableCategories: string[]; interpretation: string}
  visibleRows: number
  visibleKinds: Record<string, number>
  capturedItemCount: number | null
  rewardsFeedItemCount: number | null
}

export type BoostDefinition = {
  id: string
  name: string
  details: string
  hash: string
  sources: { url: string; sha256: string }[]
}
export type BoostTransition = {
  kind: "BOOST_DISCOVERED" | "BOOST_DEFINITION_CHANGED"
  id: string
  before: BoostDefinition | null
  after: BoostDefinition
  firstObservedAt: string
  confirmedAt: string
  firstSnapshotId: string
  snapshotId: string
}
export type BoostIntelligence = {
  version: 1
  scoreNeutral: true
  snapshotId: string
  capturedAt: string
  coverage: "COMPLETE" | "PARTIAL"
  baselineEstablished: boolean
  scriptCount: number
  scannedCount: number
  observedCount: number
  conflictCount: number
  candidateCount: number
  records: {
    id: string
    candidate: boolean
    expectedName: string | null
    firstSeenAt: string | null
    lastSeenAt: string | null
    observedThisSweep: boolean
    status: "CODE_VERIFIED" | "NOT_OBSERVED" | "UNVERIFIED_CANDIDATE" | "CONFLICTING_DEFINITIONS"
    observed: BoostDefinition | null
    confirmed: BoostDefinition | null
    pending: { hash: string; firstObservedAt: string; snapshotId: string } | null
  }[]
  transitions: BoostTransition[]
  interpretation: string
}

export type HashBoostIntelligence = {
  version: 1
  scoreNeutral: true
  scope: "ONE_OBSERVED_RECIPIENT"
  status: "RECIPIENT_WINDOW_SCANNED" | "PARTIAL" | "UNAVAILABLE" | "STALE"
  recipient: string
  checkedAt: string
  coverage: {pages: number; signatureRows: number; memoCandidates: number; detailRequests: number; unresolved: number; errors: number; invalid: number; windowBoundaryReached: boolean; cacheTruncated: boolean}
  windows: {hours: number; payments: number; uniquePayers: number; lamports: string; sol: number}[]
  interpretation: string
}

export type RadarData = {
  boostIntelligence?: BoostIntelligence | null
  hashBoostIntelligence?: HashBoostIntelligence | null
  portalActivity?: PortalActivity | null
  buildCalibration?: {mode: string; rawChangedFileCount: number; firstPartyScriptChanges: number; scoringMovementPct: number; rawMovementPct: number; novelKeywords: string[]; excludedKeywordCount: number; interpretation: string}
  id: string
  snapshotId?: string

  totalFiles: number
  added: number
  changed: number
  movementCount: number

  movementPct: number
  movementPercent?: number

  addedPct: number
  addedPercent?: number

  changedPct: number
  changedPercent?: number

  signals: string[]
  backendSignals?: string[]

  patternScore: number
  patterns: RadarPattern[]

  activationProbability: number
  rawActivationProbability?: number

  score: number
  rawScore?: number
  scorePercent?: number

  intensityClass?: string
  overdrive?: boolean

  portalArmed?: boolean
  launchImminent?: boolean

  level: RadarLevel | string
  significance: string
  rarityScore: number
  focusAreas: string[]
  sensitiveHits: string[]
  changeTypes: string[]

  insight: string
  confidence: number
  tags: string[]
  summary: string
  note: string
  whyItMatters?: string

  changedFiles: string[]
  generatedAt: string

  trend?: number
  trendDirection?: TrendDirection | string

  breakdown?: RadarBreakdown
  advancedSignals?: AdvancedSignals
  thresholdDriftReport?: ThresholdDriftReport

  evidenceCorrelation?: {
    apiResponseDrift?: boolean
    newApiRoute?: boolean
    newLiveApiRoute?: boolean
    backendSignal?: boolean
    criticalKeyword?: boolean
    surfaceMovement?: boolean
    onchainMovement?: boolean
    evidenceCount?: number
    domainCount?: number
    classification?: "NONE" | "ISOLATED" | "MULTI_SURFACE" | "STRONG" | string
    domains?: {
      api?: boolean
      backend?: boolean
      semantic?: boolean
      webSurface?: boolean
      onchain?: boolean
    }
  }

  temporalCorrelation?: {
    windowMinutes?: number
    domainCount?: number
    sequence?: string[]
    events?: Array<{
      domain?: string
      seenAt?: string
      source?: string
    }>
    firstSeenAt?: string | null
    lastSeenAt?: string | null
    spanMinutes?: number | null
    classification?: "NONE" | "LOOSE" | "CLUSTERED" | "TIGHT_CLUSTER" | string
  }

  featureActivationEvidence?: {
    classification?: string
    comparable?: boolean

    buildChanged?: boolean
    previousBuildId?: string | null
    currentBuildId?: string | null

    unlockedFlags?: string[]
    lockedFlags?: string[]

    activatedRoutes?: Array<{
      route?: string | null
      previousStatus?: number | null
      currentStatus?: number | null
    }>

    deactivatedRoutes?: Array<{
      route?: string | null
      previousStatus?: number | null
      currentStatus?: number | null
    }>

    observedDormantRoutes?: Array<{
      route?: string
      status?: number | null
      finalUrl?: string | null
    }>

    convergence?: boolean
    activationCluster?: boolean
    buildIdSource?: string
    bundleCount?: number
    bundleDiff?: FeatureActivationBundleDiff
    semanticChange?: {
      level?: string
      score?: number
      highValueEvidence?: string[]
      reasons?: string[]
    }
  }

  routeApiIntelligence?: {
    discovered?: { total?: number }
    freshDiscoveries?: unknown[]
    dormantToLive?: unknown[]
    liveToDormant?: unknown[]
    liveApiRoutes?: unknown[]
  }
  activationTimeline?: ActivationTimeline
  activationDecision?: ActivationDecision

  discovery?: DiscoveryMeta

  observability?: {
    status?: "HEALTHY" | "DEGRADED" | "BLIND_SPOT" | "UNKNOWN"
    blindSpot?: boolean
    degraded?: boolean
    reasons?: string[]
    navigationOk?: boolean
    documentCaptured?: boolean
    capturedResponseCount?: number
    firstPartyResponseCount?: number
    apiResponseCount?: number
    firstPartyApiCount?: number
  }

  alphaClass?: string
  alphaScore?: number
  triggerState?: string
  suggestedAction?: string

  activationState?: string
  activationAction?: string

  alertSignature?: string
  eta?: string
  eventType?: string
  matchedSignals?: string[]
  priority?: string
  signalFusion?: string
  signalRegime?: string
  signature?: string
}

export type AlertItem = {
  id?: string
  snapshotId?: string
  sentAt?: string
  generatedAt?: string
  priority?: string
  reason?: string
  signature?: string
  alertSignature?: string

  score?: number
  rawScore?: number
  scorePercent?: number

  activationProbability?: number
  rawActivationProbability?: number

  level?: RadarLevel | string
  trend?: number
  trendDirection?: TrendDirection | string

  movementPct?: number
  movementPercent?: number

  portalArmed?: boolean
  launchImminent?: boolean

  tags?: string[]
  patterns?: RadarPattern[]
  summary?: string
  insight?: string
  focusAreas?: string[]
  signals?: string[]
  signalType?: string
  probability?: RadarProbability | string

  eventType?: string
  signalFusion?: string
  signalRegime?: string
  alphaClass?: string
  triggerState?: string
  suggestedAction?: string
  eta?: string
}

export type SentinelSurface = {
  label: string
  url: string
  currentStatus?: number | string
}

export type SentinelKeywordTrigger = {
  label: string
  url: string
  keywords: string[]
}

export type SentinelThreshold = {
  hasCandidateActivation?: boolean
  hasKeywordTrigger?: boolean
  hasMultiSurfaceChange?: boolean
  highPrioritySurfaceChanged?: boolean
  multipleSurfaceChange?: boolean
}

export type SentinelEvent = {
  id?: string
  checkedAt?: string
  triggeredAt?: string
  generatedAt?: string
  sentAt?: string

  surface?: string
  surfaces?: string[]

  changedSurfaces?: SentinelSurface[]
  keywordTriggers?: SentinelKeywordTrigger[]

  maxPriority?: number
  threshold?: SentinelThreshold

  status?: number
  finalUrl?: string
  changed?: boolean

  triggerReason?: string
  triggerThreshold?: string
  summary?: string
  reason?: string

  level?: RadarLevel | string
  signalType?: string
  probability?: RadarProbability | string
}

export type HeartbeatData = {
  source?: string
  triggerEvent?: string | null
  workflowRunId?: string | null
  workflowRunNumber?: number | null
  actor?: string | null
  lastRunAt?: string | null
  lastSuccessAt?: string | null
  status?: string
  scheduleMinutes?: number
}

export type RadarApiSyncMeta = {
  latestGeneratedAt?: string | null
  historyLatestAt?: string | null
  heartbeatAt?: string | null
  sentinelLatestAt?: string | null
  isSynchronized: boolean
  driftMs: number
}


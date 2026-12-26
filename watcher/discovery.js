const { analyzeBoostCatalog } = require("./lib/boost-intelligence");
const fs = require("fs-extra");
const path = require("path");
const { observationOf, successful, compareApiResponses } = require("./lib/api-observation");
const {
  firstPartyResponse, isActivationApi, isDynamicAccountRoute,
  extractActivationApiRoutes, isolateActivityMarkup, observePortalActivity,
} = require("./lib/portal-activity");

const { firstPartyScripts, visibleMarkup, vocabulary } = require("./lib/sweep-calibration");

const knownSurfaceFile = path.join(__dirname, "known-surface.json");
const outputFile = path.join(__dirname, "..", "public", "data", "discovery.json");

function getLatestSnapshotDir() {
  const snapshotsDir = path.join(process.cwd(), "snapshots");

  if (!fs.existsSync(snapshotsDir)) return null;

  const folders = fs
    .readdirSync(snapshotsDir)
    .filter((f) => f.includes("_"))
    .sort()
    .reverse();

  if (folders.length === 0) return null;

  return path.join(snapshotsDir, folders[0]);
}

function normalizeText(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function uniqueClean(values) {
  return [...new Set(values.map(normalizeText).filter(Boolean))];
}

function extractVisibleLabelsFromHtml(html) {
  const textMatches = [];
  const tagRegex = />\s*([^<>]{2,120}?)\s*</g;

  const ignoredLabelSet = new Set([
    "use",
    "get",
    "new",
    "all",
    "more",
    "home",
    "menu",
    "explore",
    "learn",
    "terms",
    "privacy",
    "login",
    "sign",
    "button",
    "open",
    "close",
    "click",
    "submit",
    "loading",
    "pond",
    "pond0x",
    "pondd🤝x",
    "sol",
    "apy",
  ]);

  let match;
  while ((match = tagRegex.exec(html)) !== null) {
    const text = normalizeText(match[1]);

    if (!text) continue;
    if (text.length < 2) continue;
    if (/^[0-9\s.,:%$-]+$/.test(text)) continue;
    if (/^[^\p{L}\p{N}]+$/u.test(text)) continue;
    if (/^v\d+$/i.test(text)) continue;
    if (ignoredLabelSet.has(text)) continue;

    if (
      text.startsWith("follow ") ||
      text.startsWith("join ") ||
      text.startsWith("learn more") ||
      text.startsWith("read more")
    ) {
      continue;
    }

    if (
      text.includes("function(") ||
      text.includes("=>") ||
      text.includes("document.") ||
      text.includes("window.") ||
      text.includes("appendchild") ||
      text.includes("createelement") ||
      text.includes("getelementbyid") ||
      text.includes("queryselector") ||
      text.includes("addeventlistener") ||
      text.includes("innerhtml") ||
      text.includes("javascript") ||
      text.includes("{") ||
      text.includes("}") ||
      text.includes(";")
    ) {
      continue;
    }

    if (/[\(\)\[\]=]/.test(text)) continue;

    textMatches.push(text);
  }

  return uniqueClean(textMatches);
}

function extractRoutesFromHtml(html) {
  const routes = [];
  const hrefRegex = /href=["']([^"'#]+)["']/gi;

  let match;
  while ((match = hrefRegex.exec(html)) !== null) {
    let href = String(match[1] || "").trim().toLowerCase();

    if (!href) continue;
    if (href.startsWith("http")) continue;
    if (href.startsWith("mailto:")) continue;
    if (href.startsWith("tel:")) continue;

    if (!href.startsWith("/")) href = `/${href}`;
    if (isDynamicAccountRoute(href)) continue;

    if (href.startsWith("/_next/")) continue;
    if (href.startsWith("/static/")) continue;
    if (href.startsWith("/images/")) continue;
    if (href.startsWith("/img/")) continue;
    if (href.startsWith("/favicon")) continue;

    if (
      href.endsWith(".css") ||
      href.endsWith(".js") ||
      href.endsWith(".png") ||
      href.endsWith(".jpg") ||
      href.endsWith(".jpeg") ||
      href.endsWith(".svg") ||
      href.endsWith(".webp") ||
      href.endsWith(".ico") ||
      href.endsWith(".json") ||
      href.endsWith(".map") ||
      href.endsWith(".txt") ||
      href.endsWith(".xml")
    ) {
      continue;
    }

    routes.push(href);
  }

  return [...new Set(routes)];
}

function extractApiRoutesFromText(text) {
  return extractActivationApiRoutes(text);
}

function extractKeywordCandidates(labels) {
  const words = [];

  const ignoredKeywordSet = new Set([
    "daily",
    "total",
    "distributed",
    "swaps",
    "rewards",
    "wallet",
    "change",
    "connect",
    "pond",
    "pond0x",
    "pondd",
    "coinmarketcap",
  ]);

  for (const label of labels) {
    const parts = label
      .split(/[^a-z0-9]+/i)
      .map(normalizeText)
      .filter(Boolean);

    for (const part of parts) {
      if (part.length < 4) continue;
      if (ignoredKeywordSet.has(part)) continue;

      if (
        part.includes("document") ||
        part.includes("appendchild") ||
        part.includes("window") ||
        part.includes("createelement") ||
        part.includes("queryselector") ||
        part.includes("innerhtml") ||
        part.includes("addeventlistener") ||
        part.includes("coinmarketcap") ||
        part.includes("coingecko") ||
        part.includes("dexscreener")
      ) {
        continue;
      }

      words.push(part);
    }
  }

  return uniqueClean(words);
}

function extractCriticalKeywordsFromText(text) {
  const source = normalizeText(text);

  const candidates = [
    "claim",
    "claim now",
    "eligible",
    "active",
    "canclaim",
    "isenabled",
    "enabled",
    "disabled",
    "available rewards",
    "wallet",
    "account",
    "verify",
    "signin",
    "signmessage",
    "verifysignature",
    "nonce",
    "reward",
    "rewards",
    "airdrop",
    "payout",
    "portal",
  ];

  const hits = vocabulary(source);
  // Keep the existing discovery keyword vocabulary, with token boundaries.
  return candidates.filter((k) => hits.has(k));
}

function isNoisyDynamicLabel(value) {
  const normalized = normalizeText(value);

  if (!normalized) return true;

  const exactNoise = new Set([
    "just now",
    "messages",
    "maybe",
    "maybe pond0x",
  ]);

  if (exactNoise.has(normalized)) {
    return true;
  }

  // Relative-time UI text.
  if (
    /^(just now|\d+\s*(s|sec|secs|second|seconds|m|min|mins|minute|minutes|h|hr|hrs|hour|hours)(?:\s*ago)?)$/.test(
      normalized
    )
  ) {
    return true;
  }

  // Dynamic mining/feed counters such as:
  // "⛏️ mining burned 5.7m b"
  if (
    normalized.includes("mining") &&
    normalized.includes("burned") &&
    /\d/.test(normalized)
  ) {
    return true;
  }

  return false;
}

function pickKeyFunctionCandidate(
  newLabels,
  newRoutes,
  newApiRoutes,
  newKeywords,
  criticalKeywords
) {
  const firstCritical = criticalKeywords.find(Boolean);
  if (firstCritical) return `critical:${firstCritical}`;

  const firstApi = newApiRoutes.find(Boolean);
  if (firstApi) return `api:${firstApi}`;

  const firstUsefulLabel = newLabels.find(Boolean);
  if (firstUsefulLabel) return firstUsefulLabel;

  const firstUsefulRoute = newRoutes.find(Boolean);
  if (firstUsefulRoute) return firstUsefulRoute;

  const firstUsefulKeyword = newKeywords.find(Boolean);
  if (firstUsefulKeyword) return firstUsefulKeyword;

  return null;
}

async function readSnapshotTextFiles(snapshotDir) {
  if (!snapshotDir) {
    return {
      html: "",
      jsText: "",
      apiText: "",
      apiEntries: [],
    };
  }

  const htmlFile = path.join(snapshotDir, "index.html");
  const apiFile = path.join(snapshotDir, "api.json");
  const assetsDir = path.join(snapshotDir, "assets");

  let html = "";
  let apiText = "";
  let apiEntries = [];
  let jsText = "";

  if (await fs.pathExists(htmlFile)) {
    html = await fs.readFile(htmlFile, "utf8");
  }

  if (await fs.pathExists(apiFile)) {
    try {
      const apiJson = await fs.readJson(apiFile);

      apiEntries = Array.isArray(apiJson) ? apiJson.filter(firstPartyResponse) : [];
      // Activity feed metadata and payload are observations, not activation strings.
      apiText = JSON.stringify(apiEntries.filter(entry => isActivationApi(entry.url) && successful(entry) && new URL(entry.url).pathname !== "/api/solana/rpc"));
    } catch {
      apiText = "";
    }
  }

  if (await fs.pathExists(assetsDir)) {
    let captured = [];
    try { captured = await fs.readJson(path.join(snapshotDir, "urls.json")); } catch {}
    const jsFiles = [...firstPartyScripts(captured)].sort();

    const chunks = [];

    for (const file of jsFiles) {
      try {
        const full = path.join(assetsDir, file);
        const content = await fs.readFile(full, "utf8");

        chunks.push(analyzeBoostCatalog(content).activationText);
      } catch {
        // Ignore binary/minified read failures.
      }
    }

    jsText = chunks.join("\n");
  }

  return {
    html,
    jsText,
    apiText,
    apiEntries,
  };
}

async function readFirstPartyApiSchemas(
  snapshotDir
) {
  if (!snapshotDir) {
    return {};
  }

  const apiFile =
    path.join(snapshotDir, "api.json");

  if (!(await fs.pathExists(apiFile))) {
    return {};
  }

  try {
    const apiJson =
      await fs.readJson(apiFile);

    if (!Array.isArray(apiJson)) {
      return {};
    }

    const schemas = {};

    for (const entry of apiJson) {
      if (!firstPartyResponse(entry)) continue;

      let route;

      try {
        route =
          new URL(entry.url).pathname;
      } catch {
        continue;
      }

      if (!isActivationApi(route)) continue;

      schemas[route] = {
        apiObservation: observationOf(entry),
        schemaFingerprint:
          entry.schemaFingerprint || null,

        schemaPaths:
          Array.isArray(entry.schemaPaths)
            ? [...entry.schemaPaths].sort()
            : [],

        size:
          Number(entry.size || 0),

        status:
          Number(entry.status || 0),
      };
    }

    return schemas;
  } catch {
    return {};
  }
}

async function main() {
  const snapshotDir = getLatestSnapshotDir();

  let known = {
    knownLabels: [],
    knownRoutes: [],
    knownApiRoutes: [],
    knownKeywords: [],
    ignoredWords: [],
  };

  if (await fs.pathExists(knownSurfaceFile)) {
    known = await fs.readJson(knownSurfaceFile);
  }

  const knownLabels = new Set(
    uniqueClean(known.knownLabels || [])
  );

  const knownRoutes = new Set(
    (known.knownRoutes || []).map((x) =>
      String(x).toLowerCase().trim()
    )
  );

  const knownApiRoutes = new Set(
    (known.knownApiRoutes || []).map((x) =>
      String(x).toLowerCase().trim()
    )
  );

  const knownKeywords = new Set(
    uniqueClean(known.knownKeywords || [])
  );

  const ignoredWords = new Set(
    uniqueClean(known.ignoredWords || [])
  );

  const {
    html,
    jsText,
    apiText,
    apiEntries,
  } = await readSnapshotTextFiles(snapshotDir);
  const activationHtml = visibleMarkup(isolateActivityMarkup(html).cleaned);

  const observedApiSchemas =
  await readFirstPartyApiSchemas(
    snapshotDir
  );

  const declaredText = [
    activationHtml,
    jsText,
  ].join("\n\n");

  const combinedText = [
    declaredText,
    apiText,
  ].join("\n\n");

  const declaredApiRoutes =
    extractApiRoutesFromText(declaredText);

  const capturedApiRoutes = uniqueClean(apiEntries.map(entry => {
    try { return new URL(entry.url).pathname; } catch { return null; }
  }).filter(isActivationApi));

  const liveApiRoutes = uniqueClean(apiEntries.filter(successful).map(entry => {
    try { return new URL(entry.url).pathname; } catch { return null; }
  }).filter(isActivationApi));

  const labelsFromHtml =
    extractVisibleLabelsFromHtml(activationHtml);

  const routesFromHtml =
    extractRoutesFromHtml(activationHtml);

  const apiRoutes = uniqueClean([
    ...declaredApiRoutes,
    ...capturedApiRoutes,
  ]).filter(isActivationApi);

  const keywordCandidates =
    extractKeywordCandidates(labelsFromHtml).filter(
      (word) => !ignoredWords.has(word)
    );

  const criticalKeywords =
    extractCriticalKeywordsFromText(combinedText);

  let previousDiscovery = {};

  if (await fs.pathExists(outputFile)) {
    try {
      previousDiscovery =
        await fs.readJson(outputFile);
    } catch {
      previousDiscovery = {};
    }
  }

  const portalActivity = observePortalActivity({
    html,
    entries: apiEntries,
    previous: previousDiscovery.portalActivity || null,
    snapshotId: snapshotDir ? path.basename(snapshotDir) : null,
    readBody(entry) {
      if (!snapshotDir || !entry.file) return null;
      const fullPath = path.resolve(snapshotDir, entry.file);
      const root = path.resolve(snapshotDir);
      if (!fullPath.startsWith(root + path.sep) || !fs.existsSync(fullPath)) return null;
      if (fs.statSync(fullPath).size > 2 * 1024 * 1024) return null;
      return fs.readFileSync(fullPath, "utf8");
    },
  });

  const previousApiSchemas =
  previousDiscovery.observedApiSchemas &&
  typeof previousDiscovery.observedApiSchemas === "object"
    ? previousDiscovery.observedApiSchemas
    : {};

  const hasPreviousApiSchemaBaseline =
    Object.keys(previousApiSchemas).length > 0;

  const changedApiResponseRoutes = [];

  if (hasPreviousApiSchemaBaseline) {
    for (
      const [
        route,
        currentSchema,
      ] of Object.entries(
        observedApiSchemas
      )
    ) {
      const previousSchema =
        previousApiSchemas[route];

      if (!previousSchema) {
        continue;
      }

      const currentId = snapshotDir ? path.basename(snapshotDir) : null;
      const distinctSamples = !!previousDiscovery.sourceSnapshotId && !!currentId && previousDiscovery.sourceSnapshotId < currentId;
      const change = compareApiResponses(previousSchema, currentSchema, distinctSamples);
      if (change) changedApiResponseRoutes.push({ route, ...change });
    }
  }

  const apiResponseDrift = {
  scoreNeutral: true,
  previousSnapshotId: previousDiscovery.sourceSnapshotId || null,
  detected:
    changedApiResponseRoutes.length > 0,

  changedRouteCount:
    changedApiResponseRoutes.length,

  changedRoutes:
    changedApiResponseRoutes.slice(
      0,
      25
    ),
};

  const currentCapturedApiRouteSet = new Set(
    capturedApiRoutes.map((route) =>
      String(route || "").toLowerCase().trim()
    )
  );

  const hasPreviousLiveApiBaseline =
    previousDiscovery.detectorVersion === 2 && Array.isArray(previousDiscovery.capturedApiRoutes) && previousDiscovery.sourceSnapshotId !== (snapshotDir ? path.basename(snapshotDir) : null);

  const previousLiveApiRouteSet = new Set(uniqueClean([
    ...(previousDiscovery.knownCapturedApiRoutes || []),
    ...(previousDiscovery.capturedApiRoutes || []),
    ...(previousDiscovery.liveApiRoutes || []),
  ]));

  const declaredOnlyApiRoutes =
    declaredApiRoutes.filter((route) => {
      const normalized =
        String(route || "").toLowerCase().trim();

      return (
        normalized &&
        !currentCapturedApiRouteSet.has(normalized)
      );
    });

  const newLiveApiRoutes =
    hasPreviousLiveApiBaseline
      ? liveApiRoutes.filter((route) => {
          const normalized =
            String(route || "").toLowerCase().trim();

          return (
            normalized && normalized !== "/api/solana/rpc" &&
            !previousLiveApiRouteSet.has(normalized)
          );
        })
      : [];

  const previousObservedLabels = new Set(
    uniqueClean(
      previousDiscovery.observedLabels ||
      previousDiscovery.newLabels ||
      []
    )
  );

  const previousObservedRoutes = new Set(
    (
      previousDiscovery.observedRoutes ||
      previousDiscovery.newRoutes ||
      []
    ).map((x) =>
      String(x).toLowerCase().trim()
    )
  );

  const previousObservedApiRoutes = new Set(
    (
      previousDiscovery.observedApiRoutes ||
      previousDiscovery.newApiRoutes ||
      []
    ).map((x) =>
      String(x).toLowerCase().trim()
    )
  );

  const previousObservedKeywords = new Set(
    uniqueClean(
      previousDiscovery.observedKeywords ||
      previousDiscovery.newKeywords ||
      []
    )
  );

  const previousObservedCriticalKeywords = new Set(
    uniqueClean(
      previousDiscovery.observedCriticalKeywords ||
      previousDiscovery.criticalKeywords ||
      []
    )
  );

  /*
   * ============================================================
   * FRESH DISCOVERY DELTA
   * ============================================================
   *
   * Something is considered NEW only when it is absent from:
   *
   * 1. The long-term known surface.
   * 2. The previous discovery sweep.
   *
   * This prevents persistent routes and strings such as:
   *
   * /rewards
   * /claim
   * wallet
   * account
   * auth
   * portal
   *
   * from being interpreted as fresh evidence every sweep.
   */

  const newLabels = labelsFromHtml.filter((label) => {
    const normalized = normalizeText(label);

    return (
      normalized &&
      !isNoisyDynamicLabel(label) &&
      !knownLabels.has(normalized) &&
      !previousObservedLabels.has(normalized)
    );
  });

  const newRoutes = routesFromHtml.filter((route) => {
    const normalized =
      String(route || "")
        .toLowerCase()
        .trim();

    return (
      normalized &&
      !knownRoutes.has(normalized) &&
      !previousObservedRoutes.has(normalized)
    );
  });

  const newApiRoutes = apiRoutes.filter((route) => {
    const normalized =
      String(route || "")
        .toLowerCase()
        .trim();

    return (
      normalized &&
      !knownApiRoutes.has(normalized) &&
      !previousObservedApiRoutes.has(normalized)
    );
  });

  const newKeywords = keywordCandidates.filter(
    (word) => {
      const normalized = normalizeText(word);

      return (
        normalized &&
        !isNoisyDynamicLabel(word) &&
        !knownKeywords.has(normalized) &&
        !knownLabels.has(normalized) &&
        !previousObservedKeywords.has(normalized)
      );
    }
  );

  /*
   * Critical keywords require the same treatment.
   *
   * Seeing "claim" repeatedly is OBSERVED STATE.
   * Seeing "claim" for the first time is FRESH DISCOVERY.
   */

  const newCriticalKeywords =
    criticalKeywords.filter((keyword) => {
      const normalized =
        normalizeText(keyword);

      return (
        normalized &&
        !previousObservedCriticalKeywords.has(
          normalized
        )
      );
    });

  /*
   * Candidate selection now uses ONLY fresh evidence.
   */

  const keyFunctionCandidate =
    pickKeyFunctionCandidate(
      newLabels,
      newRoutes,
      newApiRoutes,
      newKeywords,
      newCriticalKeywords
    );

  /*
   * Unknown change is TRUE only when a fresh delta exists.
   */

  const newUnknownChange =
    newLabels.length > 0 ||
    newRoutes.length > 0 ||
    newApiRoutes.length > 0 ||
    newKeywords.length > 0 ||
    newCriticalKeywords.length > 0;

  /*
   * Bind discovery to the snapshot that was ACTUALLY inspected.
   *
   * This is intentionally NOT taken from latest.json.
   *
   * radar.js can compare this value against its current snapshot
   * and reject stale discovery evidence.
   */

  const currentSnapshotId =
    snapshotDir
      ? path.basename(snapshotDir)
      : null;

  const result = {
    checkedAt: new Date().toISOString(),

    detectorVersion: 2,
    capturedApiRoutes,
    knownCapturedApiRoutes: uniqueClean([...previousLiveApiRouteSet, ...capturedApiRoutes]),
    sourceSnapshotId: currentSnapshotId,
    snapshotDir: currentSnapshotId,

    newUnknownChange,
    keyFunctionCandidate,
    portalActivity,

    /*
     * ==========================================================
     * FRESH DELTAS
     * ==========================================================
     *
     * These fields represent genuinely new discoveries.
     *
     * Radar scoring may use these as fresh evidence.
     */

    newLabels:
      newLabels.slice(0, 15),

    newRoutes:
      newRoutes.slice(0, 15),

    newApiRoutes:
      newApiRoutes.slice(0, 20),

    newKeywords:
      newKeywords.slice(0, 20),

    criticalKeywords:
      newCriticalKeywords.slice(0, 20),

    /*
     * ==========================================================
     * OBSERVED STATE
     * ==========================================================
     *
     * These fields preserve what currently exists in the
     * inspected surface.
     *
     * They are useful for research and diagnostics but MUST NOT
     * automatically be interpreted as fresh activation evidence.
     */

    observedLabels:
      labelsFromHtml.slice(0, 250),

    observedRoutes:
      routesFromHtml.slice(0, 250),

    liveApiRoutes:
      liveApiRoutes.slice(0, 100),

    // Compatibility field: a generic HTTP response is not independent activation evidence.
    newLiveApiRoutes: [],
    newCapturedApiSuccessRoutes: newLiveApiRoutes.slice(0, 100),

    declaredApiRoutes:
      declaredApiRoutes.slice(0, 250),

    declaredOnlyApiRoutes:
      declaredOnlyApiRoutes.slice(0, 250),

    observedApiRoutes:
      apiRoutes.slice(0, 250),

    observedApiSchemas,

    apiResponseDrift,

    observedKeywords:
      keywordCandidates.slice(0, 250),

    observedCriticalKeywords:
      criticalKeywords.slice(0, 100),

    /*
     * Diagnostics make it easier to verify that the false-positive
     * fix is behaving correctly.
     */

    diagnostics: {
      previousSnapshotId:
        previousDiscovery.snapshotDir ||
        previousDiscovery.sourceSnapshotId ||
        null,

      freshCounts: {
        labels: newLabels.length,
        routes: newRoutes.length,
        apiRoutes: newApiRoutes.length,
        liveApiRoutes: newLiveApiRoutes.length,
        keywords: newKeywords.length,
        criticalKeywords:
          newCriticalKeywords.length,
      },

      observedCounts: {
        labels: labelsFromHtml.length,
        routes: routesFromHtml.length,
        apiRoutes: apiRoutes.length,
        keywords: keywordCandidates.length,
        criticalKeywords:
          criticalKeywords.length,
      },
    },
  };

  await fs.ensureDir(
    path.dirname(outputFile)
  );

  await fs.writeJson(
    outputFile,
    result,
    {
      spaces: 2,
    }
  );

  console.log(
    `Discovery complete | unknown=${result.newUnknownChange} | candidate=${result.keyFunctionCandidate || "none"}`
  );
}

main().catch((error) => {
  console.error(
    "discovery.js failed:",
    error
  );

  process.exit(1);
});

"use strict";
const { createHash } = require("node:crypto");
// Only passive observations of known read-only calls. Never retain request bodies,
// IDs, query strings or parameters; the digest is for sample comparability only.
const READ_METHODS = new Set(["getAccountInfo", "getMultipleAccounts", "getBalance", "getTokenAccountBalance", "getTokenSupply", "getSlot", "getBlockHeight", "getLatestBlockhash", "getSignatureStatuses"]);
const canonical = value => Array.isArray(value) ? value.map(canonical) : value && typeof value === "object" ? Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])])) : value;
function observeApi({ url, method, status, requestBody, responseBody }) {
  let response = null, request = null;
  try { response = JSON.parse(responseBody); } catch {}
  let rpcMethod = null, requestFingerprint = null, solanaRpc = false;
  try {
    const u = new URL(url);
    solanaRpc = ["https://www.pond0x.com","https://pond0x.com"].includes(u.origin) && u.pathname === "/api/solana/rpc";
    if (solanaRpc && method === "POST" && !u.search && typeof requestBody === "string" && requestBody.length <= 32768) {
      request = JSON.parse(requestBody);
      if (request?.jsonrpc === "2.0" && READ_METHODS.has(request.method) && Object.hasOwn(request, "id") && (Array.isArray(request.params) || request.params === undefined)) {
        rpcMethod = request.method;
        requestFingerprint = createHash("sha256").update(JSON.stringify(canonical([rpcMethod, request.params ?? []]))).digest("hex");
      }
    }
  } catch {}
  let responseClass = "UNKNOWN";
  if (status >= 200 && status < 300) {
    if (solanaRpc || response?.jsonrpc === "2.0" || rpcMethod) {
      const matched = rpcMethod && response?.jsonrpc === "2.0" && response.id === request.id;
      responseClass = matched && Object.hasOwn(response, "result") && !Object.hasOwn(response, "error") ? "RPC_RESULT"
        : matched && response.error && !Object.hasOwn(response,"result") ? "RPC_ERROR" : "RPC_UNVERIFIED";
    } else if (response && typeof response === "object" && (response.error || response.success === false || response.ok === false)) responseClass = "APPLICATION_ERROR";
    else if (method === "HEAD" || method === "OPTIONS") responseClass = "PROBE_ONLY";
    else responseClass = "HTTP_SUCCESS";
  } else if (status === 404) responseClass = "HTTP_NOT_FOUND";
  else if ([401,403,405].includes(status)) responseClass = "HTTP_RESTRICTED";
  else if (status >= 300 && status < 400) responseClass = "HTTP_REDIRECT";
  else if (status >= 400 && status < 600) responseClass = "HTTP_ERROR";
  return { version: 2, responseClass, rpcMethod, requestFingerprint };
}
function observationOf(entry) {
  if (entry?.apiObservation?.version === 2) return entry.apiObservation;
  // Historical 2xx is HTTP reachability only. The recorded preview may be truncated.
  return { ...observeApi({ url: entry?.url, method: entry?.method, status: Number(entry?.status), responseBody: entry?.bodyPreview }), version: 1 };
}
function successful(entry) {
  return ["HTTP_SUCCESS", "RPC_RESULT"].includes(observationOf(entry).responseClass);
}
function compareApiResponses(previous, current, distinctSamples = false) {
  const before = previous.apiObservation || observationOf(previous);
  const after = current.apiObservation || observationOf(current);
  const previousStatus = Number(previous.status) || null, currentStatus = Number(current.status) || null;
  const previousFingerprint = previous.schemaFingerprint || null, currentFingerprint = current.schemaFingerprint || null;
  const requestComparable = distinctSamples && !!before.requestFingerprint && before.requestFingerprint === after.requestFingerprint && before.rpcMethod === after.rpcMethod;
  if (previousStatus === currentStatus && previousFingerprint === currentFingerprint && (before.responseClass === after.responseClass || previous.apiObservation?.version !== 2)) return null;
  // A restriction/404/5xx or verified RPC error -> matching successful read.
  // The old capture must actually contain a comparable request digest.
  const failure = ["HTTP_NOT_FOUND","HTTP_RESTRICTED","HTTP_ERROR","RPC_ERROR","APPLICATION_ERROR"].includes(before.responseClass);
  const functional = requestComparable && failure && after.responseClass === "RPC_RESULT";
  const prevPaths = new Set(previous.schemaPaths || []), curPaths = new Set(current.schemaPaths || []);
  return {
    previousStatus, currentStatus, previousFingerprint, currentFingerprint,
    previousResponseClass: before.responseClass, currentResponseClass: after.responseClass,
    requestComparable, rpcMethod: after.rpcMethod || null,
    classification: functional ? "FUNCTIONAL_API_TRANSITION" : "HTTP_RESPONSE_CHANGE_UNVERIFIED",
    previousSize: Number(previous.size || 0), currentSize: Number(current.size || 0),
    sizeDelta: Number(current.size || 0) - Number(previous.size || 0),
    addedPaths: [...curPaths].filter(v => !prevPaths.has(v)).sort(),
    removedPaths: [...prevPaths].filter(v => !curPaths.has(v)).sort(),
  };
}
module.exports = { observeApi, observationOf, successful, compareApiResponses };

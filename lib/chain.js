// Tamper-evident event log. Every event stores the hash of the event before it, so
// changing, removing or reordering any past event breaks every hash that follows.
// The printed answer script carries the last hash as its verification code.
import crypto from "node:crypto";

export function sha256(text) {
  return crypto.createHash("sha256").update(text, "utf8").digest("hex");
}

// JSON with sorted keys, so the same event always produces the same hash.
export function stableStringify(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return "[" + value.map(stableStringify).join(",") + "]";
  const keys = Object.keys(value)
    .filter((key) => value[key] !== undefined)
    .sort();
  return "{" + keys.map((key) => JSON.stringify(key) + ":" + stableStringify(value[key])).join(",") + "}";
}

export function genesisHash(sessionId) {
  return sha256("apni-kalam/v1/" + sessionId);
}

export function linkEvent(prevHash, body) {
  return { ...body, prev: prevHash, hash: sha256(prevHash + "\n" + stableStringify(body)) };
}

export function verifyChain(sessionId, events) {
  let prev = genesisHash(sessionId);
  for (let i = 0; i < events.length; i++) {
    const { prev: storedPrev, hash, ...body } = events[i];
    if (storedPrev !== prev || sha256(prev + "\n" + stableStringify(body)) !== hash) {
      return { ok: false, brokenAt: i, count: events.length, head: null };
    }
    prev = hash;
  }
  return { ok: true, brokenAt: null, count: events.length, head: prev };
}

// Short code an invigilator can write on the paper copy: first 12 hex characters in 3 groups.
export function verificationCode(head) {
  if (!head) return null;
  const s = head.slice(0, 12).toUpperCase();
  return s.slice(0, 4) + "-" + s.slice(4, 8) + "-" + s.slice(8, 12);
}

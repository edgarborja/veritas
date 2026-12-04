// Pairing links. One link tells a viewer everything it needs to reach a worker:
//
//   <viewerUrl>?worker=npub1...&relay=wss://a&relay=wss://b&name=Home#invite=<token>
//
// The worker's public key and relays are not secret, so they go in the query
// string. The single-use invite token goes in the #fragment, which browsers
// never send to the web host. A link never contains a private key.

import * as nip19 from "nostr-tools/nip19";
import { DEFAULT_RELAYS, LIMITS } from "./protocol.js";

export const hexToNpub = (hex) => nip19.npubEncode(hex);

/** Accepts hex or npub. Returns hex, or null if it is neither. */
export function npubToHex(input) {
  const s = String(input).trim();
  if (/^[0-9a-f]{64}$/.test(s)) return s;
  try {
    const d = nip19.decode(s);
    if (d.type === "npub") return d.data;
  } catch {
    /* not an npub */
  }
  return null;
}

/** Returns a normalized ws:// or wss:// URL without credentials, or null. */
export function normalizeRelayUrl(input) {
  const raw = String(input).trim();
  if (raw.length > 256) return null;
  let u;
  try {
    u = new URL(raw.includes("://") ? raw : `wss://${raw}`);
  } catch {
    return null;
  }
  if (u.protocol !== "wss:" && u.protocol !== "ws:") return null;
  if (u.username || u.password || !u.hostname) return null;
  u.hash = "";
  const s = u.toString();
  return u.pathname === "/" && !u.search ? s.slice(0, -1) : s;
}

const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));

export function buildPairingUrl(viewerUrl, { workerPubkey, relays, name, invite }) {
  const u = new URL(viewerUrl);
  u.searchParams.set("worker", hexToNpub(workerPubkey));
  const list = relays.slice(0, LIMITS.maxRelays);
  if (!sameSet(list, DEFAULT_RELAYS)) for (const r of list) u.searchParams.append("relay", r);
  if (name) u.searchParams.set("name", name.slice(0, 64));
  if (invite) u.hash = `invite=${encodeURIComponent(invite)}`;
  return u.toString();
}

/**
 * Parse an untrusted pairing link. Returns null when it names no valid worker.
 *
 * Relays must be wss:// unless `allowInsecureRelays` is set (local development
 * only): a ws:// URL in a link would make the browser open a plain connection
 * to any host the link's author chose, including one on the user's own network.
 */
export function parsePairingUrl(url, { allowInsecureRelays = false } = {}) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  const worker = u.searchParams.get("worker");
  const workerPubkey = worker ? npubToHex(worker) : null;
  if (!workerPubkey) return null;
  const relays = u.searchParams
    .getAll("relay")
    .map(normalizeRelayUrl)
    .filter((r) => r && (allowInsecureRelays || r.startsWith("wss://")));
  const unique = [...new Set(relays)].slice(0, LIMITS.maxRelays);
  const name = u.searchParams.get("name")?.replace(/[\u0000-\u001f]/g, "").slice(0, 64) || undefined;
  const token = new URLSearchParams(u.hash.replace(/^#/, "")).get("invite");
  const invite = token && /^[A-Za-z0-9_-]{16,128}$/.test(token) ? token : undefined;
  return { workerPubkey, relays: unique.length ? unique : [...DEFAULT_RELAYS], name, invite };
}

// The encrypted channel: turn a JSON message into a signed, NIP-44 encrypted
// Nostr event addressed to one recipient, and back again.
//
// The sender signs the event with its real key. That signature is the only
// authentication there is: the receiver learns who sent a message from
// event.pubkey after verifying it, never from a field inside the message.

import { finalizeEvent, verifyEvent } from "nostr-tools/pure";
import * as nip44 from "nostr-tools/nip44";
import { LIMITS, nowSec } from "./protocol.js";

const encoder = new TextEncoder();

/**
 * Build a signed, encrypted event.
 * @param {object} o
 * @param {number} o.kind
 * @param {Uint8Array} o.sk       sender secret key
 * @param {string} o.to           recipient pubkey (hex)
 * @param {object} o.message      JSON-serializable message
 * @param {number} [o.ttlSec]     NIP-40 expiration, seconds from now
 * @param {string[][]} [o.tags]   extra tags, e.g. [["e", requestEventId]]
 */
export function seal({ kind, sk, to, message, ttlSec = LIMITS.requestTtlSec, tags = [] }) {
  const plaintext = JSON.stringify(message);
  if (encoder.encode(plaintext).length > LIMITS.maxPlaintextBytes) {
    const err = new Error("message too large for one event");
    err.code = "too_large";
    throw err;
  }
  const key = nip44.v2.utils.getConversationKey(sk, to);
  const created_at = nowSec();
  return finalizeEvent(
    {
      kind,
      created_at,
      tags: [["p", to], ["expiration", String(created_at + ttlSec)], ...tags],
      content: nip44.v2.encrypt(plaintext, key),
    },
    sk,
  );
}

/**
 * Verify and decrypt an event addressed to us.
 * Relays are untrusted: they may hand us events we did not ask for, so every
 * check here runs on every event. Throws on anything that does not pass.
 * @returns {{ from: string, message: unknown }}
 */
export function open(event, sk, ownPubkey) {
  if (!verifyEvent(event)) throw new Error("bad signature");
  if (!event.tags.some((t) => t[0] === "p" && t[1] === ownPubkey)) throw new Error("not addressed to us");
  const key = nip44.v2.utils.getConversationKey(sk, event.pubkey);
  const message = JSON.parse(nip44.v2.decrypt(event.content, key));
  return { from: event.pubkey, message };
}

/**
 * Rejects stale, future-dated and already-seen events.
 *
 * Without this, anyone who can read a relay could capture an encrypted
 * request and publish it again later, and the worker would run it twice.
 * `notBefore` should be the process start time: the seen-id table is empty
 * after a restart, so anything older than the process must be refused.
 */
export class ReplayGuard {
  #seen = new Map();
  #notBefore;
  #max;

  constructor({ notBefore = 0, maxEntries = 50_000 } = {}) {
    this.#notBefore = notBefore;
    this.#max = maxEntries;
  }

  /** @returns {"ok" | "stale" | "future" | "replay"} */
  check(id, createdAt, now = nowSec()) {
    if (createdAt < now - LIMITS.maxAgeSec || createdAt < this.#notBefore) return "stale";
    if (createdAt > now + LIMITS.maxSkewSec) return "future";
    for (const [k, until] of this.#seen) {
      if (until >= now) break; // insertion order is expiry order
      this.#seen.delete(k);
    }
    if (this.#seen.has(id)) return "replay";
    if (this.#seen.size >= this.#max) this.#seen.delete(this.#seen.keys().next().value);
    this.#seen.set(id, now + LIMITS.maxAgeSec + LIMITS.maxSkewSec);
    return "ok";
  }
}

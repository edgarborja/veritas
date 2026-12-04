// The wire contract, in one file. Worker and viewer both import it, so they
// cannot drift apart. docs/protocol.md in the guide describes the same thing
// in prose; if you change this file, change your copy of that document too.

/** Rename these three when you copy the template. */
export const APP = {
  id: "veritas", // config directory name and service name
  name: "Veritas",
  version: "0.1.0",
};

/** Bump only when the envelope itself changes incompatibly. New methods do not need a bump. */
export const PROTOCOL_VERSION = 1;

// Event kinds. Pick your own numbers for your app and check them against
// https://github.com/nostr-protocol/nips#event-kinds first.
//   20000-29999  ephemeral: relays forward to live subscribers and store nothing
//   30000-39999  addressable: relays keep the newest event per (kind, pubkey, d tag)
export const KIND_REQUEST = 25910; // viewer -> worker, NIP-44 encrypted
export const KIND_RESPONSE = 25911; // worker -> viewer, NIP-44 encrypted
export const KIND_STATUS = 35910; // worker -> everyone, plaintext heartbeat (optional)

/** Used when a pairing link names no relays. Changing this breaks such links. */
export const DEFAULT_RELAYS = ["wss://nos.lol", "wss://relay.damus.io", "wss://relay.primal.net", "wss://relay.k1.sv"];

export const LIMITS = {
  /**
   * Largest message, before encryption. Public relays refuse much less than NIP-44's 65,535-byte maximum:
   * relay.primal.net rejects ephemeral events over 32,768 bytes. 20,000 bytes pad to 20,480 and encode to about
   * 27.4 KB of base64, so the whole signed event stays under 32 KB.
   */
  maxPlaintextBytes: 20_000,
  /** How long a request stays valid. Also the NIP-40 expiration on the event. */
  requestTtlSec: 120,
  /** Accepted clock difference between the two machines. */
  maxAgeSec: 180,
  maxSkewSec: 90,
  maxRelays: 8,
};

/**
 * Roles, assigned per paired key by the worker (never claimed by the caller).
 *   owner     everything; their review decision is the final one
 *   reviewer  read the library, record review decisions, request analyses
 *   reader    read the library and the recorded decisions
 *   agent     a Claude Code (or other) instance that takes analysis jobs (protocol phase 2)
 */
export const ROLES = ["owner", "reviewer", "reader", "agent"];

/** Which roles may call each method. Methods not listed here are refused for every role except owner. */
export const PERMISSIONS = {
  info: ["owner", "reviewer", "reader", "agent"],
  "library.summary": ["owner", "reviewer", "reader"],
  "library.list": ["owner", "reviewer", "reader"],
  "book.get": ["owner", "reviewer", "reader"],
  "book.conflicts": ["owner", "reviewer", "reader"],
  "book.claims": ["owner", "reviewer", "reader"],
  "book.details": ["owner", "reviewer", "reader"],
  "book.cover": ["owner", "reviewer", "reader"],
  // The full text of licensed books (QDEC-0026 in the analysis project): not for readers.
  "book.text": ["owner", "reviewer"],
  "book.place": ["owner", "reviewer"],
  "review.list": ["owner", "reviewer", "reader"],
  "me.summary": ["owner", "reviewer", "reader"],
  "me.leave": ["owner", "reviewer", "reader", "agent"],
  "library.overview": ["owner"],
  "library.authors": ["owner"],
  "review.withdraw": ["owner", "reviewer"],
  "review.submit": ["owner", "reviewer"],
};

export const ERROR_CODES = [
  "forbidden",
  "no_library",
  "not_found",
  "stale",
  "unauthorized",
  "pending_approval",
  "rate_limited",
  "invalid_request",
  "unsupported_version",
  "unknown_method",
  "too_large",
  "expired",
  "internal",
];

/** Thrown by handlers to return a specific error to the caller. Anything else becomes "internal". */
export class RpcError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

const ID_RE = /^[A-Za-z0-9_-]{16,64}$/;
const METHOD_RE = /^[a-z][A-Za-z0-9.]{0,63}$/;

export const nowSec = () => Math.floor(Date.now() / 1000);

export function newId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Request envelope: { v, id, method, params?, exp } */
export function buildRequest(method, params) {
  const req = { v: PROTOCOL_VERSION, id: newId(), method, exp: nowSec() + LIMITS.requestTtlSec };
  if (params !== undefined) req.params = params;
  return req;
}

/**
 * Validate an untrusted, already-decrypted request.
 * Returns { ok: true, req } or { ok: false, code, id? }.
 */
export function parseRequest(value) {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return { ok: false, code: "invalid_request" };
  const { v, id, method, params, exp, ...rest } = value;
  if (typeof id !== "string" || !ID_RE.test(id)) return { ok: false, code: "invalid_request" };
  if (v !== PROTOCOL_VERSION) return { ok: false, code: "unsupported_version", id };
  if (Object.keys(rest).length > 0) return { ok: false, code: "invalid_request", id };
  if (typeof method !== "string" || !METHOD_RE.test(method)) return { ok: false, code: "invalid_request", id };
  if (!Number.isInteger(exp)) return { ok: false, code: "invalid_request", id };
  if (exp < nowSec()) return { ok: false, code: "expired", id };
  if (exp > nowSec() + 600) return { ok: false, code: "invalid_request", id };
  if (params !== undefined && (typeof params !== "object" || params === null)) return { ok: false, code: "invalid_request", id };
  return { ok: true, req: { v, id, method, params: params ?? {}, exp } };
}

/** Response envelope: { v, id, ok: true, result } or { v, id, ok: false, error: { code, message } } */
export const okResponse = (id, result) => ({ v: PROTOCOL_VERSION, id, ok: true, result: result ?? null });
export const errorResponse = (id, code, message) => ({
  v: PROTOCOL_VERSION,
  id,
  ok: false,
  error: { code, message: message ?? code },
});

/** Validate an untrusted, already-decrypted response. Returns the response or null. */
export function parseResponse(value) {
  if (typeof value !== "object" || value === null) return null;
  if (typeof value.id !== "string" || typeof value.ok !== "boolean") return null;
  if (value.ok) return { id: value.id, ok: true, result: value.result ?? null };
  const e = value.error;
  if (typeof e !== "object" || e === null || typeof e.code !== "string") return null;
  return { id: value.id, ok: false, error: { code: e.code, message: typeof e.message === "string" ? e.message : e.code } };
}

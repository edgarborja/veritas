// The worker: one outbound subscription per relay, and a gate that every
// incoming event must pass before a handler runs.
//
//   relay -> kind and time checks -> signature -> addressed to us -> decrypt
//         -> replay check -> envelope validation -> allow list -> rate limit
//         -> handler -> encrypted response

import WebSocket from "ws";
import { useWebSocketImplementation } from "nostr-tools/pool";
import { finalizeEvent, getPublicKey } from "nostr-tools/pure";
import { open, ReplayGuard, seal } from "../../shared/channel.js";
import { newPool } from "../../shared/client.js";
import {
  APP,
  KIND_REQUEST,
  KIND_RESPONSE,
  KIND_STATUS,
  LIMITS,
  RpcError,
  errorResponse,
  nowSec,
  okResponse,
  parseRequest,
} from "../../shared/protocol.js";
import { cleanLabel } from "./config.js";

const STATUS_INTERVAL_SEC = 60;

/** Fixed-window counter: at most `limit` hits per key per minute. */
// One unreachable relay must never stop the worker.
// - Node 22's built-in WebSocket re-fires "error" when nostr-tools closes a socket whose connection failed, and the
//   two recurse until the stack overflows. The `ws` package does not, so the worker uses it.
// - nostr-tools closes a socket that is still connecting when its connection timeout fires, and removes its own
//   handlers. `ws` then emits "error" with no listener, which Node treats as fatal. A permanent no-op listener
//   absorbs it; nostr-tools still sees errors through `onerror` and reconnects as usual.
class RelaySocket extends WebSocket {
  constructor(...args) {
    super(...args);
    this.on("error", () => {});
  }
}
useWebSocketImplementation(RelaySocket);

class RateLimiter {
  #windows = new Map();
  allow(key, limit) {
    const minute = Math.floor(Date.now() / 60_000);
    const w = this.#windows.get(key);
    if (!w || w.minute !== minute) {
      if (this.#windows.size > 10_000) this.#windows.clear();
      this.#windows.set(key, { minute, count: 1 });
      return limit >= 1;
    }
    return ++w.count <= limit;
  }
}

/**
 * @param {object} o
 * @param {import("./config.js").Store} o.store
 * @param {Record<string, Function>} o.handlers
 * @param {(level: string, msg: string) => void} [o.log]
 * @returns {{ pubkey: string, stop: () => void }}
 */
export function startWorker({ store, handlers, pool = newPool(), log = () => {} }) {
  const sk = store.secretKey();
  const pubkey = getPublicKey(sk);
  const startedAt = nowSec();
  const replay = new ReplayGuard({ notBefore: startedAt - 5 });
  const limiter = new RateLimiter();
  const methods = Object.keys(handlers);
  const relays = store.config.relays;

  async function reply(requestEvent, message) {
    let event;
    try {
      event = seal({ kind: KIND_RESPONSE, sk, to: requestEvent.pubkey, message, tags: [["e", requestEvent.id]] });
    } catch (err) {
      // A handler returned more than fits in one event. Tell the caller instead of going silent.
      if (err.code !== "too_large") throw err;
      event = seal({
        kind: KIND_RESPONSE,
        sk,
        to: requestEvent.pubkey,
        message: errorResponse(message.id, "too_large", "the result does not fit in one message"),
        tags: [["e", requestEvent.id]],
      });
    }
    try {
      await Promise.any(pool.publish(relays, event));
    } catch {
      log("warn", `no relay accepted the response to ${message.id.slice(0, 8)}`);
    }
  }

  /** Access requests are the one thing a stranger gets an answer to. */
  function pair(sender, params) {
    if (store.findUser(sender)) return { status: "approved" };
    const label = cleanLabel(params.label);
    if (typeof params.invite === "string") {
      // Checked before the strangers' shared budget, so a flood of junk
      // requests cannot make a real invitation fail.
      const invite = store.redeemInvite(params.invite);
      if (!invite) return { status: "denied" };
      store.addUser(sender, invite.label || label, invite.role ?? "reader"); // name and role come from the invite, not the caller
      log("info", `invite redeemed by ${sender.slice(0, 8)}`);
      return { status: "approved" };
    }
    if (!limiter.allow("strangers", store.config.limits.strangerRequestsPerMinute)) return null;
    store.addPending(sender, label);
    log("info", `access requested by ${sender.slice(0, 8)}`);
    return { status: "pending" };
  }

  async function onEvent(event) {
    // Cheap checks first: every later step costs CPU that strangers can make us spend.
    if (event.kind !== KIND_REQUEST) return;
    const now = nowSec();
    if (event.created_at < now - LIMITS.maxAgeSec || event.created_at > now + LIMITS.maxSkewSec) return;

    let from, message;
    try {
      ({ from, message } = open(event, sk, pubkey)); // signature, addressee, decryption
    } catch {
      return;
    }
    if (replay.check(event.id, event.created_at, now) !== "ok") return;

    const parsed = parseRequest(message);
    const user = store.findUser(from);

    if (!user) {
      // Unknown key. Answer access requests and nothing else: no error, no
      // hint that a worker is listening here.
      if (parsed.ok && parsed.req.method === "pair") {
        const result = pair(from, parsed.req.params);
        if (result) await reply(event, okResponse(parsed.req.id, result));
      }
      return;
    }

    if (!parsed.ok) {
      if (parsed.id) await reply(event, errorResponse(parsed.id, parsed.code));
      return;
    }
    const { id, method, params } = parsed.req;
    if (!limiter.allow(from, store.config.limits.requestsPerMinute)) {
      return reply(event, errorResponse(id, "rate_limited"));
    }
    if (method === "pair") return reply(event, okResponse(id, { status: "approved" }));
    if (!Object.hasOwn(handlers, method)) return reply(event, errorResponse(id, "unknown_method"));

    const started = Date.now();
    try {
      const result = await handlers[method](params, { sender: from, user, methods, workerName: store.config.name });
      await reply(event, okResponse(id, result));
      log("info", `${method} for ${from.slice(0, 8)} ok in ${Date.now() - started} ms`);
    } catch (err) {
      const known = err instanceof RpcError;
      await reply(event, known ? errorResponse(id, err.code, err.message) : errorResponse(id, "internal"));
      log(known ? "info" : "error", `${method} for ${from.slice(0, 8)} failed: ${known ? err.code : err?.stack || err}`);
    }
  }

  const sub = pool.subscribeMany(
    relays,
    // `since: now` on purpose. Ephemeral events are not stored anyway, but if
    // you move to a stored kind this bound is what stops a restart from
    // re-running every command a relay still remembers.
    { kinds: [KIND_REQUEST], "#p": [pubkey], since: startedAt },
    { onevent: (event) => onEvent(event).catch((err) => log("error", String(err?.stack || err))) },
  );

  let statusTimer = null;
  const publishStatus = () => {
    if (!store.config.publicStatus) return;
    const created_at = nowSec();
    const event = finalizeEvent(
      {
        kind: KIND_STATUS,
        created_at,
        tags: [["d", "status"], ["expiration", String(created_at + STATUS_INTERVAL_SEC * 3)]],
        content: JSON.stringify({ at: Date.now(), name: store.config.name, version: APP.version }),
      },
      sk,
    );
    Promise.any(pool.publish(relays, event)).catch(() => log("warn", "no relay accepted the status event"));
  };
  publishStatus();
  statusTimer = setInterval(publishStatus, STATUS_INTERVAL_SEC * 1000);

  log("info", `listening on ${relays.length} relay(s): ${relays.join(", ")}`);
  return {
    pubkey,
    stop() {
      clearInterval(statusTimer);
      sub.close();
      pool.close(relays);
    },
  };
}

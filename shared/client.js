// WorkerClient: call a worker's methods from a browser (or from Node).
//
//   const client = new WorkerClient({ sk, workerPubkey, relays });
//   client.start();
//   const info = await client.call("info");

import { SimplePool } from "nostr-tools/pool";
import { getPublicKey } from "nostr-tools/pure";
import { open, seal } from "./channel.js";
import { KIND_REQUEST, KIND_RESPONSE, KIND_STATUS, buildRequest, nowSec, parseResponse } from "./protocol.js";

/**
 * Both options are off by default in nostr-tools, and both are required.
 * Without the ping, a socket whose TCP connection died (laptop sleep, Wi-Fi
 * handoff, NAT idle timeout) still reports itself open, and publishes and
 * subscriptions go nowhere without any error. Without reconnect, a socket
 * that is known to be dead is never rebuilt.
 */
export const newPool = () => new SimplePool({ enablePing: true, enableReconnect: true });

export class WorkerError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

export class WorkerClient {
  #sk;
  #pubkey;
  #pending = new Map();
  #sub = null;

  constructor({ sk, workerPubkey, relays, pool = newPool() }) {
    this.#sk = sk;
    this.#pubkey = getPublicKey(sk);
    this.workerPubkey = workerPubkey;
    this.relays = relays;
    this.pool = pool;
  }

  get pubkey() {
    return this.#pubkey;
  }

  /** Open the one long-lived subscription that all responses arrive on. */
  start() {
    if (this.#sub) return;
    this.#sub = this.pool.subscribeMany(
      this.relays,
      {
        kinds: [KIND_RESPONSE],
        authors: [this.workerPubkey],
        "#p": [this.#pubkey],
        // Deliberately loose. A tight `since` silently hides valid responses
        // when this machine's clock is a few seconds ahead of the worker's.
        // Correctness comes from matching the decrypted `id`, not from time.
        since: nowSec() - 300,
      },
      { onevent: (event) => this.#onResponse(event) },
    );
  }

  #onResponse(event) {
    // A relay can send anything, whatever the filter says. Check it ourselves.
    if (event.kind !== KIND_RESPONSE || event.pubkey !== this.workerPubkey) return;
    let res;
    try {
      res = parseResponse(open(event, this.#sk, this.#pubkey).message);
    } catch {
      return;
    }
    const waiter = res && this.#pending.get(res.id);
    if (!waiter) return; // late, duplicate (one copy per relay) or not ours
    this.#pending.delete(res.id);
    clearTimeout(waiter.timer);
    if (res.ok) waiter.resolve(res.result);
    else waiter.reject(new WorkerError(res.error.code, res.error.message));
  }

  /**
   * Send one request and wait for its response.
   *
   * A timeout is not proof of anything: the worker may be off, on other
   * relays, or deliberately silent because it does not know this key. Word it
   * that way in the UI ("no answer yet"), never as a hard failure.
   */
  async call(method, params, { timeoutMs = 15_000 } = {}) {
    this.start();
    const req = buildRequest(method, params);
    const event = seal({ kind: KIND_REQUEST, sk: this.#sk, to: this.workerPubkey, message: req });
    const response = new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.#pending.delete(req.id);
        reject(new WorkerError("timeout", "no answer from the worker"));
      }, timeoutMs);
      this.#pending.set(req.id, { resolve, reject, timer });
    });
    response.catch(() => {}); // the caller awaits it below; avoid an unhandled rejection in between
    try {
      // One relay accepting the event is enough.
      await Promise.any(this.pool.publish(this.relays, event));
    } catch {
      const waiter = this.#pending.get(req.id);
      if (waiter) {
        clearTimeout(waiter.timer);
        this.#pending.delete(req.id);
      }
      throw new WorkerError("no_relay", "no relay accepted the request");
    }
    return response;
  }

  /**
   * Read the worker's public heartbeat, if it publishes one.
   * Resolves to { at, name, version } or null. Costs no round trip to the worker.
   */
  async lastStatus({ maxWaitMs = 4000 } = {}) {
    const events = await this.pool.querySync(
      this.relays,
      { kinds: [KIND_STATUS], authors: [this.workerPubkey], "#d": ["status"] },
      { maxWait: maxWaitMs },
    );
    const newest = events.filter((e) => e.pubkey === this.workerPubkey).sort((a, b) => b.created_at - a.created_at)[0];
    if (!newest) return null;
    try {
      return JSON.parse(newest.content);
    } catch {
      return null;
    }
  }

  close() {
    this.#sub?.close();
    this.#sub = null;
    for (const { reject, timer } of this.#pending.values()) {
      clearTimeout(timer);
      reject(new WorkerError("closed", "client closed"));
    }
    this.#pending.clear();
  }
}

// One place for every call to the library: it keeps under the library's limit of 60 requests a minute, waits
// out the pauses the library asks for, stops retrying for a screen that is gone, and tells the page whether
// the library is answering. A call with no answer is never presented as proof that the library is off.

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export class Cancelled extends Error {
  constructor() {
    super("cancelled");
    this.code = "cancelled";
  }
}

export function createApi(transport, { pauseMs = 8000, budget = 50, onState = () => {} } = {}) {
  const sent = []; // times of the calls of the last minute

  /** Leave room under the limit: past `budget` calls in a minute, wait for the oldest to age out. */
  async function throttle(onPause, alive) {
    for (;;) {
      const now = Date.now();
      while (sent.length && now - sent[0] > 60_000) sent.shift();
      if (sent.length < budget) return sent.push(now);
      onPause?.();
      await wait(Math.min(60_000 - (now - sent[0]) + 50, 5000));
      if (alive && !alive()) throw new Cancelled();
    }
  }

  /** `alive()` (optional) says whether the screen that asked still wants the answer. */
  async function call(method, params, { onPause, alive } = {}) {
    for (let attempt = 0; ; attempt++) {
      if (alive && !alive()) throw new Cancelled();
      await throttle(onPause, alive);
      try {
        const res = await transport.call(method, params);
        onState("ok");
        return res;
      } catch (err) {
        if (err.code === "rate_limited" && attempt < 8) {
          onPause?.();
          await wait(pauseMs);
          continue;
        }
        if (err.code === "timeout" || err.code === "no_relay") onState("silent");
        else onState("ok"); // an error reply is still a reply
        throw err;
      }
    }
  }

  /** Fetch every page of a list method, in order. */
  async function all(method, params, onPage, opts) {
    let offset = 0;
    for (let guard = 0; offset !== null && offset !== undefined && guard < 500; guard++) {
      const res = await call(method, { ...params, offset }, opts);
      onPage(res.items ?? [], res);
      if (res.next !== null && res.next !== undefined && !(res.next > offset)) break; // a list that does not advance
      offset = res.next;
    }
  }

  return { call, all };
}

// A review session over one book: its report, its observations, everyone's visible decisions, and the
// decisions the person has made that the library has not confirmed yet.
//
// The owner's record is append-only, so «Deshacer» is made real here: a decision is held for a few seconds
// before it is sent. Until the library confirms it, the decision also lives in the outbox (store.js), so
// closing the page, a lost connection or a slow library never lose it: it is sent again on the next visit.

import { dropOutbox, getDraft, putOutbox, setDraft } from "./store.js";

export const UNDO_MS = 10_000;
const keyOf = (type, id) => `${type}:${id}`;
const sameTarget = (d, type, id) => d.target_type === type && d.target_id === id;

export class BookSession {
  constructor(app, id) {
    this.app = app;
    this.id = id;
    this.book = null;
    this.observations = [];
    this.observationsLoaded = false;
    this.decisions = [];
    this.hidden = {};
    this.reviewsLoaded = false;
    this.claims = null;
    this.local = new Map(); // key -> { type, id, hash, decision, comment, at, state: held|sending|failed, timer }
    this.confirmed = new Map(); // key -> record saved in this visit (survives a slower review.list)
    this.listeners = new Set();
    this.queue = Promise.resolve();
    this.ready = null;
    this.observationsReady = null;
    this.reviewsReady = null;
    this.claimsReady = null;
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  emit(event = "change", detail) {
    for (const fn of [...this.listeners]) fn(event, detail);
  }

  // ---- loading. Three independent requests: the report, the observations and the decisions. A screen waits
  // only for what it needs; none of them is ever replaced by an empty result when it fails.

  /** The report (enough for the book page). Observations and decisions start loading alongside. */
  load(opts) {
    if (!this.ready) {
      const p = this.app.api.call("book.get", { id: this.id }, opts).then((book) => {
        this.book = book;
      });
      this.ready = p;
      p.catch(() => this.ready === p && (this.ready = null));
    }
    this.loadObservations().catch(() => {});
    this.loadReviews().catch(() => {});
    return this.ready;
  }

  loadObservations(opts) {
    if (!this.observationsReady) {
      const p = (async () => {
        const items = [];
        await this.app.api.all("book.conflicts", { id: this.id }, (pageItems) => items.push(...pageItems), opts);
        const order = this.app.vocab.classOrder;
        const rank = (c) => order.indexOf(c.class) + 1 || order.length + 1;
        this.observations = items.map((c, i) => ({ ...c, i })).sort((a, b) => rank(a) - rank(b) || a.i - b.i);
        this.observationsLoaded = true;
        this.emit();
      })();
      this.observationsReady = p;
      p.catch(() => this.observationsReady === p && (this.observationsReady = null));
    }
    return this.observationsReady;
  }

  /** Everyone's visible decisions on this book, page by page. */
  loadReviews(opts) {
    if (!this.reviewsReady) {
      const p = (async () => {
        const decisions = [];
        let hidden = {};
        let offset = 0;
        for (let guard = 0; offset !== null && offset !== undefined && guard < 500; guard++) {
          const res = await this.app.api.call("review.list", { book: this.id, offset }, opts);
          decisions.push(...(res.decisions ?? []));
          hidden = res.hidden ?? hidden;
          if (res.next !== null && res.next !== undefined && !(res.next > offset)) break;
          offset = res.next;
        }
        // A decision confirmed during this visit may be newer than what the list returned.
        for (const [key, rec] of this.confirmed) {
          const listed = decisions.find((d) => d.mine && keyOf(d.target_type, d.target_id) === key);
          if (listed && listed.at >= rec.at) continue;
          if (listed) decisions.splice(decisions.indexOf(listed), 1);
          decisions.push(rec);
        }
        this.decisions = decisions;
        this.hidden = hidden;
        this.reviewsLoaded = true;
        this.emit();
      })();
      this.reviewsReady = p;
      p.catch(() => this.reviewsReady === p && (this.reviewsReady = null));
    }
    return this.reviewsReady;
  }

  /** The report changed: fetch everything again, keeping what the person was doing. */
  async reload() {
    this.ready = null;
    this.observationsReady = null;
    this.reviewsReady = null;
    this.claimsReady = null;
    this.claims = null;
    this.detailsReady = null;
    this.detailsLoaded = false;
    this.confirmed.clear();
    await this.load();
    await Promise.all([this.observationsReady, this.reviewsReady]);
  }

  /**
   * The rest of the report and the reasons behind each rating (`book.details`, paged), merged into `this.book`.
   * A worker without that method already sends everything in the header.
   */
  loadDetails(opts) {
    if (!this.detailsReady) {
      const p = (async () => {
        await this.load(opts);
        if (this.app.can("book.details")) {
          const items = [];
          await this.app.api.all("book.details", { id: this.id }, (page) => items.push(...page), opts);
          const report = { ...(this.book.report ?? {}) };
          const reasons = new Map();
          for (const d of items) {
            if (d?.kind === "report" && typeof d.key === "string") report[d.key] = d.value;
            else if (d?.kind === "rubric" && d.id) reasons.set(d.id, d);
          }
          const rubric = (this.book.rubric ?? []).map((r) => {
            const { kind, id, ...why } = reasons.get(r.id) ?? {};
            return { ...r, ...why };
          });
          this.book = { ...this.book, report, rubric };
        }
        this.detailsLoaded = true;
      })();
      this.detailsReady = p;
      p.catch(() => this.detailsReady === p && (this.detailsReady = null));
    }
    return this.detailsReady;
  }

  loadClaims() {
    if (!this.claimsReady) {
      const items = [];
      const p = this.app.api.all("book.claims", { id: this.id }, (page) => items.push(...page)).then(() => (this.claims = items));
      this.claimsReady = p;
      p.catch(() => this.claimsReady === p && (this.claimsReady = null));
    }
    return this.claimsReady;
  }

  refreshReviews() {
    this.reviewsReady = null;
    return this.loadReviews().catch(() => {});
  }

  // ---- reading decisions

  /** The person's own decision on a target: the one being held or sent, or the recorded one. */
  mine(type, id) {
    const local = this.local.get(keyOf(type, id));
    if (local) return { decision: local.decision, comment: local.comment, at: local.at, stale: false, state: local.state };
    const rec = this.decisions.find((d) => d.mine && sameTarget(d, type, id));
    return rec ? { decision: rec.decision, comment: rec.comment, at: rec.at, stale: !!rec.stale, state: "saved" } : null;
  }
  others(type, id) {
    return this.decisions.filter((d) => !d.mine && sameTarget(d, type, id)).sort((a, b) => Number(!!b.final) - Number(!!a.final) || a.at - b.at);
  }

  /** open | decided | deferred | stale | failed */
  status(type, id) {
    const m = this.mine(type, id);
    if (!m) return "open";
    if (m.state === "failed") return "failed";
    if (m.stale) return "stale";
    return m.decision === "defer" ? "deferred" : "decided";
  }
  observationStatus(i) {
    return this.status("claim", this.observations[i].claim_id);
  }
  progress() {
    const tally = { total: this.observations.length, decided: 0, deferred: 0, open: 0, again: 0, by: {} };
    for (const o of this.observations) {
      const s = this.status("claim", o.claim_id);
      if (s === "decided") {
        tally.decided++;
        const d = this.mine("claim", o.claim_id).decision;
        tally.by[d] = (tally.by[d] ?? 0) + 1;
      } else if (s === "deferred") tally.deferred++;
      else {
        tally.open++; // still to decide: never seen, or to be looked at again (the analysis changed, or the save failed)
        if (s !== "open") tally.again++;
      }
    }
    return tally;
  }
  /** Where to resume: the first observation still without a current decision, or -1 when none is left. */
  firstOpen(from = 0) {
    const n = this.observations.length;
    for (let k = 0; k < n; k++) {
      const i = (from + k) % n;
      if (!["decided", "deferred"].includes(this.observationStatus(i))) return i;
    }
    return -1;
  }
  reportStatus() {
    return this.status("book", this.id);
  }

  // ---- deciding

  decide({ type, id, hash, decision, comment = "" }) {
    const key = keyOf(type, id);
    // A decision still held on the same target is replaced, not sent: only what the person ended on is recorded.
    const previous = this.local.get(key);
    if (previous?.state === "held") {
      clearTimeout(previous.timer);
      this.local.delete(key);
    }
    this.flush();
    const entry = { type, id, hash, decision, comment: comment.trim(), at: Date.now(), state: "held" };
    entry.timer = setTimeout(() => this.#send(key, entry), UNDO_MS);
    this.local.set(key, entry);
    putOutbox({ book: this.id, ...entry });
    // The note stays as a draft until the library confirms it.
    setDraft(this.id, type, id, { decision, text: entry.comment });
    this.emit();
    return key;
  }

  /** A decision found in the outbox when the page opens: send it now. */
  resume({ type, id, hash, decision, comment, at }) {
    const key = keyOf(type, id);
    if (this.local.has(key)) return;
    const entry = { type, id, hash, decision, comment: comment ?? "", at, state: "held" };
    this.local.set(key, entry);
    this.#send(key, entry);
  }

  /** Take back the decision that is still being held. Returns its target, or null if it was already sent. */
  undo(key) {
    const entry = this.local.get(key);
    if (!entry || entry.state !== "held") return null;
    clearTimeout(entry.timer);
    this.local.delete(key);
    dropOutbox(this.id, entry.type, entry.id, entry.at);
    setDraft(this.id, entry.type, entry.id, entry.comment ? { decision: entry.decision, text: entry.comment } : null);
    this.emit();
    return entry;
  }

  /**
   * Withdraw the person's decision on a target, so it is undecided again. A decision that has not reached the
   * library yet is simply cancelled here; one the library holds is withdrawn there (its history is kept).
   */
  async withdraw(type, id) {
    const key = keyOf(type, id);
    const entry = this.local.get(key);
    if (entry?.state === "sending") await this.queue; // it is on its way: let it land, then withdraw it
    const pending = this.local.get(key);
    if (pending) {
      clearTimeout(pending.timer);
      this.local.delete(key);
      dropOutbox(this.id, pending.type, pending.id, pending.at);
    }
    setDraft(this.id, type, id, null);
    const recorded = this.decisions.some((d) => d.mine && sameTarget(d, type, id));
    if (recorded) {
      try {
        await this.app.api.call("review.withdraw", { book: this.id, target_type: type, target_id: id });
      } catch (err) {
        if (err?.code !== "not_found") {
          this.emit();
          throw err;
        }
      }
      this.confirmed.delete(key);
      this.decisions = this.decisions.filter((d) => !(d.mine && sameTarget(d, type, id)));
      // Without a decision of one's own, other people's decisions are hidden again: ask the library afresh.
      this.refreshReviews();
    }
    this.emit("withdrawn", { type, id });
  }

  /** Send now whatever is being held. */
  flush() {
    for (const [key, entry] of this.local) {
      if (entry.state === "held") {
        clearTimeout(entry.timer);
        this.#send(key, entry);
      }
    }
    return this.queue;
  }

  retry(key) {
    const entry = this.local.get(key);
    if (entry?.state === "failed") this.#send(key, entry);
    return this.queue;
  }
  retryAll() {
    for (const [key, entry] of this.local) if (entry.state === "failed") this.#send(key, entry);
    return this.queue;
  }
  failedCount() {
    return [...this.local.values()].filter((e) => e.state === "failed").length;
  }

  #send(key, entry) {
    // Only ever act on the entry that is still the current one for its target: a newer decision on the same
    // target must not be deleted, marked or overwritten by the answer to an older one.
    const isCurrent = () => this.local.get(key) === entry;
    if (!isCurrent() || entry.state === "sending") return;
    entry.state = "sending";
    this.queue = this.queue.then(async () => {
      if (!isCurrent()) return;
      try {
        const rec = await this.app.api.call("review.submit", {
          book: this.id, target_type: entry.type, target_id: entry.id, target_hash: entry.hash, decision: entry.decision, comment: entry.comment,
        });
        const saved = { ...rec, mine: true, stale: false };
        this.confirmed.set(key, saved);
        this.decisions = [...this.decisions.filter((d) => !(d.mine && sameTarget(d, entry.type, entry.id))), saved];
        dropOutbox(this.id, entry.type, entry.id, entry.at);
        if (isCurrent()) {
          this.local.delete(key);
          setDraft(this.id, entry.type, entry.id, null); // confirmed: the draft has done its job
        }
        this.emit("saved", entry);
        if (this.hidden[key]) this.refreshReviews();
      } catch (err) {
        const code = err?.code;
        if (code === "stale" || code === "not_found") {
          // The target changed before the decision arrived. Nothing was stored; the note stays on this device.
          dropOutbox(this.id, entry.type, entry.id, entry.at);
          if (isCurrent()) {
            this.local.delete(key);
            setDraft(this.id, entry.type, entry.id, { decision: entry.decision, text: entry.comment, changed: true });
          }
          if (this.ready) {
            try {
              await this.reload();
            } catch {
              /* the view will show the problem when it next loads */
            }
          }
          this.emit("report-changed", entry);
        } else if (code === "forbidden" || code === "invalid_request" || code === "too_large") {
          // Retrying cannot help. The note stays as a draft.
          dropOutbox(this.id, entry.type, entry.id, entry.at);
          if (isCurrent()) this.local.delete(key);
          this.emit(code === "forbidden" ? "forbidden" : "rejected", entry);
        } else if (isCurrent()) {
          entry.state = "failed"; // still in the outbox: it is sent again on «Reintentar» or on the next visit
          this.emit("failed", entry);
        }
      }
    });
  }

  draft(type, id) {
    return getDraft(this.id, type, id);
  }
}

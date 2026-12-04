// Veritas methods. Every method is listed in PROTOCOL.md with its parameters, result and errors.
//
// The worker only calls a handler after verifying the sender's signature and finding the sender on the allow
// list (worker.js). Here each call is additionally checked against the caller's role (PERMISSIONS in
// shared/protocol.js); the role comes from the worker's own config, never from the request.
//
// Results must fit in one event: LIMITS.maxPlaintextBytes (20 KB), set by what public relays accept. Lists are
// therefore paged by size: a call returns as many items as fit in PAGE_BUDGET bytes (always at least one) and a
// `next` offset to continue from. A single item must itself stay under the limit.

import { APP, PERMISSIONS, PROTOCOL_VERSION, RpcError } from "../../shared/protocol.js";
import { roleOf } from "./config.js";
import { Positions } from "./positions.js";
import { splitBook } from "./library.js";

const PAGE_BUDGET = 12_000;
const DECISIONS = ["agree", "disagree", "revise", "defer", "request_more_review"];
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

const bytes = (v) => Buffer.byteLength(JSON.stringify(v));
const bad = (msg) => new RpcError("invalid_request", msg);

function id(v, name = "id") {
  if (typeof v !== "string" || !ID_RE.test(v)) throw bad(`${name} must be an identifier`);
  return v;
}
function int(v, name, min, max, dflt) {
  if (v === undefined) return dflt;
  if (!Number.isInteger(v) || v < min || v > max) throw bad(`${name} must be an integer from ${min} to ${max}`);
  return v;
}
function text(v, name, max, dflt) {
  if (v === undefined) return dflt;
  if (typeof v !== "string" || v.length > max) throw bad(`${name} must be a string of at most ${max} characters`);
  return v;
}
function oneOf(v, name, allowed, dflt) {
  if (v === undefined) return dflt;
  if (!allowed.includes(v)) throw bad(`${name} must be one of ${allowed.join(", ")}`);
  return v;
}

/** Take items from `offset` until the next one would pass the budget (always at least one). */
function page(items, offset, budget = PAGE_BUDGET) {
  const out = [];
  let used = 0;
  let i = offset;
  for (; i < items.length; i++) {
    const n = bytes(items[i]);
    if (out.length && used + n > budget) break;
    out.push(items[i]);
    used += n;
  }
  return { items: out, offset, next: i < items.length ? i : null, total: items.length };
}

const norm = (s) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

export function createHandlers({ library, ledger, positions = new Positions(library.store) }) {
  const store = library.store;
  const needLib = () => {
    const lib = library.lib;
    if (!lib) throw new RpcError("no_library", "the worker has no library loaded yet");
    return lib;
  };
  const needBook = (bookId) => {
    needLib();
    const b = library.book(id(bookId, "book"));
    if (!b) throw new RpcError("not_found", "no report for that book in the current library");
    return b;
  };

  /** Latest decision per (reviewer, target), with staleness against the current bundle. */
  function decisions(bookId) {
    const book = library.book(bookId);
    const current = new Map();
    if (book) {
      current.set(`book:${bookId}`, book.target_hash);
      for (const c of book.claims) current.set(`claim:${c.id}`, c.target_hash);
    }
    const latest = latestOf(ledger.forBook(bookId));
    return [...latest.values()].map((r) => ({ ...r, stale: current.get(`${r.target_type}:${r.target_id}`) !== r.target_hash }));
  }

  // ---------------------------------------------------------------- per-reviewer progress
  //
  // An observation is a conflict in a book's report. A reviewer has "decided" it when their latest decision on it
  // is for the current version and is not "defer". A book is done when every observation is decided and the report
  // has a current, non-deferred decision.

  /** Latest decision per `${pubkey}|${type}:${id}`. */
  function latestAll() {
    return latestOf(ledger.all());
  }

  /** Latest record per reviewer and target; a withdrawal removes the decision (the history stays in the ledger). */
  function latestOf(records) {
    const latest = new Map();
    for (const r of records) {
      const key = `${r.reviewer.pubkey}|${r.target_type}:${r.target_id}`;
      if (r.decision === "withdrawn") latest.delete(key);
      else latest.set(key, r);
    }
    return latest;
  }

  /** Current (non-stale) decisions per target `${type}:${id}`, split into owner and other reviewers. */
  function currentByTarget(latest, targets) {
    const owners = new Set(store.config.access.users.filter((u) => roleOf(u) === "owner").map((u) => u.pubkey));
    const by = new Map();
    for (const r of latest.values()) {
      const t = targets.get(r.book);
      if (!t) continue;
      const current = r.target_type === "book" ? t.report : t.observations.get(r.target_id);
      if (r.target_hash !== current) continue;
      const key = `${r.target_type}:${r.target_id}`;
      if (!by.has(key)) by.set(key, { book: r.book, owner: null, reviewers: [] });
      const e = by.get(key);
      if (owners.has(r.reviewer.pubkey)) e.owner = r.decision === "defer" ? e.owner : r.decision;
      else e.reviewers.push(r.decision);
    }
    return by;
  }
  const disputed = (e) =>
    !e.owner && (e.reviewers.includes("request_more_review") || new Set(e.reviewers.filter((d) => d !== "defer" && d !== "request_more_review")).size > 1);

  function progress(bookId, pubkey, latest, targets) {
    const t = targets.get(bookId);
    if (!t) return { status: "unanalyzed", observations: 0, decided: 0, deferred: 0, stale: 0, report_decision: null, report_stale: false };
    let decided = 0, deferred = 0, stale = 0, any = false;
    for (const [claimId, hash] of t.observations) {
      const d = latest.get(`${pubkey}|claim:${claimId}`);
      if (!d) continue;
      any = true;
      if (d.target_hash !== hash) stale++;
      else if (d.decision === "defer") deferred++;
      else decided++;
    }
    const rd = latest.get(`${pubkey}|book:${bookId}`);
    const reportStale = !!rd && rd.target_hash !== t.report;
    const reportDecision = rd && !reportStale ? rd.decision : null;
    any ||= !!rd;
    const done = decided === t.observations.size && reportDecision !== null && reportDecision !== "defer";
    return {
      status: done ? "done" : any ? "in_progress" : "pending",
      observations: t.observations.size, decided, deferred, stale,
      report_decision: reportDecision, report_stale: reportStale,
    };
  }

  /**
   * Observations (and reports) waiting for the owner's final decision: reviewers disagree among themselves, or one
   * asked for another opinion, and no owner has a current, non-deferred decision on it.
   */
  function awaitingFinal(latest, targets) {
    return [...currentByTarget(latest, targets)].filter(([, e]) => disputed(e)).map(([key, e]) => ({ key, book: e.book }));
  }

  /** Review state of one book's observations across all editors, for the owner's overview. */
  function bookReview(t, by) {
    const o = { observations: t.observations.size, untouched: 0, reviewed: 0, disputed: 0, final: 0 };
    for (const claimId of t.observations.keys()) {
      const e = by.get(`claim:${claimId}`);
      if (!e || (!e.owner && !e.reviewers.some((d) => d !== "defer"))) o.untouched++;
      else if (e.owner) o.final++;
      else if (disputed(e)) o.disputed++;
      else o.reviewed++;
    }
    return o;
  }

  const RANK = { very_high: 0, high: 1, moderate: 2, low: 3 };
  /** The fixed order of "Siguiente" (docs/design/01-informe-ux.md, step 2). Lower is sooner. */
  function nextKey(s) {
    const m = s.mine;
    const group =
      m.status === "unanalyzed" ? 6
      : m.stale > 0 || m.report_stale ? 0
      : m.status === "in_progress" ? 1
      : m.status === "pending" && (s.conflicts?.contradiction ?? 0) > 0 ? 2
      : m.status === "pending" ? 3
      : 5; // done
    return [group, RANK[s.relevance] ?? 4, -m.observations];
  }
  const cmpKeys = (a, b) => {
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i];
    return 0;
  };

  function rowsWithProgress(lib, pubkey) {
    const latest = latestAll();
    const targets = library.targets();
    return { latest, targets, rows: lib.sources.map((s) => ({ ...s, glance: targets.get(s.id)?.glance ?? null, mine: progress(s.id, pubkey, latest, targets) })) };
  }

  const methods = {
    async info(_p, ctx) {
      const role = roleOf(ctx.user);
      const lib = library.lib;
      return {
        app: APP.id,
        name: ctx.workerName,
        version: APP.version,
        protocol: PROTOCOL_VERSION,
        role,
        label: ctx.user?.label ?? "",
        methods: ctx.methods.filter((m) => allowed(m, role)),
        library: lib
          ? {
              bundle_id: lib.bundle_id,
              name: lib.name,
              generated_at: lib.generated_at,
              notice: lib.notice ?? null,
              sources: lib.sources.length,
              reports: lib.sources.filter((s) => s.has_report).length,
            }
          : null,
        framework: lib?.framework ?? null,
        time: Date.now(),
      };
    },

    async "library.summary"() {
      const lib = needLib();
      const withReport = lib.sources.filter((s) => s.has_report);
      const sum = (k) => withReport.reduce((a, s) => a + (s.conflicts?.[k] ?? 0), 0);
      const count = (field) => withReport.reduce((m, s) => ((m[s[field] ?? "unknown"] = (m[s[field] ?? "unknown"] ?? 0) + 1), m), {});
      const reviewed = new Set(ledger.all().map((r) => r.book));
      return {
        sources: lib.sources.length,
        reports: withReport.length,
        pending: lib.sources.length - withReport.length,
        claims: withReport.reduce((a, s) => a + (s.claims ?? 0), 0),
        conflicts: Object.fromEntries((lib.framework.conflict_classes ?? []).filter((c) => c.id !== "none").map((c) => [c.id, sum(c.id)])),
        relevance: count("relevance"),
        reviewed_books: withReport.filter((s) => reviewed.has(s.id)).length,
      };
    },

    async "library.list"(p, ctx) {
      const lib = needLib();
      const offset = int(p.offset, "offset", 0, 100_000, 0);
      const q = norm(text(p.q, "q", 100, ""));
      const relevance = text(p.relevance, "relevance", 20, "");
      const conflict = text(p.conflict, "conflict", 30, "");
      if (p.only_reports !== undefined && typeof p.only_reports !== "boolean") throw bad("only_reports must be true or false");
      const onlyReports = p.only_reports === true;
      const tab = oneOf(p.tab, "tab", ["pending", "done", "all"], "all");
      const flag = oneOf(p.flag, "flag", ["contradiction", "stale", "attention"], undefined);
      const sort = oneOf(p.sort, "sort", ["next", "title", "score", "conflicts", "relevance"], "next");
      const role = roleOf(ctx.user);
      if (flag === "attention" && role !== "owner") throw new RpcError("forbidden", "only the owner has an attention list");
      const { latest, targets, rows: all } = rowsWithProgress(lib, ctx.sender);
      const attention = flag === "attention" ? new Set(awaitingFinal(latest, targets).map((w) => w.book)) : null;
      const conflictsOf = (s) => Object.values(s.conflicts ?? {}).reduce((a, b) => a + b, 0);
      const by = {
        next: (a, b) => cmpKeys(nextKey(a), nextKey(b)) || norm(a.title).localeCompare(norm(b.title)),
        title: (a, b) => norm(a.title).localeCompare(norm(b.title)),
        score: (a, b) => (b.score ?? -1) - (a.score ?? -1),
        conflicts: (a, b) => (b.conflicts?.contradiction ?? 0) - (a.conflicts?.contradiction ?? 0) || conflictsOf(b) - conflictsOf(a),
        relevance: (a, b) => (RANK[a.relevance] ?? 4) - (RANK[b.relevance] ?? 4) || (b.score ?? -1) - (a.score ?? -1),
      };
      const rows = all
        .filter(
          (s) =>
            (!q || norm(`${s.title} ${s.original_title ?? ""} ${(s.authors ?? []).join(" ")} ${s.id}`).includes(q)) &&
            (!relevance || s.relevance === relevance) &&
            (!conflict || (s.conflicts?.[conflict] ?? 0) > 0) &&
            (!onlyReports || s.has_report) &&
            (tab === "all" || (tab === "done" ? s.mine.status === "done" : s.mine.status === "pending" || s.mine.status === "in_progress")) &&
            (flag !== "contradiction" || (s.conflicts?.contradiction ?? 0) > 0) &&
            (flag !== "stale" || s.mine.stale > 0 || s.mine.report_stale) &&
            (!attention || attention.has(s.id)),
        )
        .sort((a, b) => (sort === "next" || a.has_report === b.has_report ? by[sort](a, b) : a.has_report ? -1 : 1));
      // The draft score is not shown to reviewers or readers (docs/design/01-informe-ux.md, open question 5).
      return page(role === "owner" ? rows : rows.map(({ score, ...r }) => r), offset);
    },

    async "me.summary"(_p, ctx) {
      const lib = needLib();
      const role = roleOf(ctx.user);
      const { latest, targets, rows } = rowsWithProgress(lib, ctx.sender);
      const books = { done: 0, in_progress: 0, pending: 0, unanalyzed: 0 };
      let stale = 0, contradictionOpen = 0;
      for (const s of rows) {
        books[s.mine.status]++;
        stale += s.mine.stale + (s.mine.report_stale ? 1 : 0);
        if ((s.conflicts?.contradiction ?? 0) > 0 && s.mine.status !== "done" && s.mine.status !== "unanalyzed") contradictionOpen++;
      }
      const candidates = rows.filter((s) => s.mine.status !== "unanalyzed" && s.mine.status !== "done");
      candidates.sort((a, b) => cmpKeys(nextKey(a), nextKey(b)) || norm(a.title).localeCompare(norm(b.title)));
      const strip = (r) => (r && role !== "owner" ? (({ score, ...x }) => x)(r) : r);
      const out = {
        name: ctx.user?.label ?? "",
        role,
        books,
        stale_decisions: stale,
        contradiction_books_open: contradictionOpen,
        next: strip(candidates[0] ?? null),
      };
      if (role === "owner") {
        const waiting = awaitingFinal(latest, targets);
        out.awaiting_final = waiting.length;
        out.awaiting_final_books = new Set(waiting.map((w) => w.book)).size;
      }
      return out;
    },

    async "book.get"(p, ctx) {
      const b = needBook(p.id);
      const { head } = splitBook(b);
      const source = library.source(b.id);
      if (roleOf(ctx.user) !== "owner") {
        delete head.score;
        delete head.rated_weight;
        return { source: source && (({ score, ...x }) => x)(source), ...head };
      }
      return { source, ...head };
    },

    /** A cover thumbnail, one per message; `cover` is its hash, so the viewer may keep it as long as the hash holds. */
    async "book.cover"(p) {
      needLib();
      const c = library.cover(p.id);
      if (!c) throw new RpcError("not_found", "no cover for this book");
      return c;
    },

    /** Where this person left off in a book's text, without the text: `{ id, blocks, block|null, at|null }`. */
    async "book.place"(p, ctx) {
      needLib();
      const s = library.source(p.id);
      if (!s?.text_blocks) throw new RpcError("not_found", "this library has no text for that book");
      const saved = positions.get(ctx.sender, s.id);
      const block = Number.isInteger(saved?.block) ? Math.min(saved.block, s.text_blocks - 1) : null;
      return { id: s.id, blocks: s.text_blocks, block, at: block === null ? null : (saved.at ?? null) };
    },

    /**
     * One reading page (about a half-letter page) of a book's text. Without `block`, the one where this person left off.
     * Asking for a block remembers it as their place in the book, unless `remember` is false.
     */
    async "book.text"(p, ctx) {
      needLib();
      const s = library.source(p.id);
      if (!s?.text_blocks) throw new RpcError("not_found", "this library has no text for that book");
      const saved = positions.get(ctx.sender, s.id)?.block ?? null;
      const asked = p.block === undefined ? (saved ?? 0) : int(p.block, "block", 0, 1_000_000, 0);
      const b = library.textBlock(s.id, asked);
      if (p.block !== undefined && p.remember !== false) positions.set(ctx.sender, s.id, b.block);
      return { id: s.id, ...b, saved: p.block !== undefined && p.remember !== false ? b.block : saved };
    },

    async "book.details"(p) {
      const b = needBook(p.id);
      return page(splitBook(b).details, int(p.offset, "offset", 0, 10_000, 0));
    },

    async "book.conflicts"(p) {
      const b = needBook(p.id);
      return page(b.conflicts, int(p.offset, "offset", 0, 10_000, 0));
    },

    async "book.claims"(p) {
      const b = needBook(p.id);
      return page(b.claims, int(p.offset, "offset", 0, 10_000, 0));
    },

    async "review.list"(p, ctx) {
      needLib();
      const bookId = id(p.book, "book");
      const offset = int(p.offset, "offset", 0, 100_000, 0);
      const all = decisions(bookId).map((r) => ({ ...r, mine: r.reviewer.pubkey === ctx.sender }));
      // Paged like every list (decisions carry comments of up to 2,000 characters); `hidden` comes with each page.
      const paged = (list, hidden) => {
        const pg = page(list, offset);
        return { book: bookId, decisions: pg.items, hidden, offset: pg.offset, next: pg.next, total: pg.total };
      };
      if (roleOf(ctx.user) === "owner") return paged(all, {});
      // Independent judgment: a reviewer sees others' decisions on a target only after deciding it themselves
      // (a current decision). Readers never decide, so they see only the owner's final decisions.
      const decidedByMe = new Set(all.filter((r) => r.mine && !r.stale).map((r) => `${r.target_type}:${r.target_id}`));
      const visible = [];
      const hidden = {};
      for (const r of all) {
        const key = `${r.target_type}:${r.target_id}`;
        if (r.mine || decidedByMe.has(key) || (roleOf(ctx.user) === "reader" && r.final)) visible.push(r);
        else hidden[key] = (hidden[key] ?? 0) + 1;
      }
      return paged(visible, hidden);
    },

    /**
     * The owner's overview of the whole library: analysis, alignment and editorial review at a glance.
     * Observation review states: untouched (no editor has decided), reviewed (editors decided and agree),
     * disputed (editors disagree or asked for another opinion), final (the owner decided).
     */
    async "library.overview"() {
      const lib = needLib();
      const targets = library.targets();
      const latest = latestAll();
      const by = currentByTarget(latest, targets);
      const withReport = lib.sources.filter((s) => s.has_report);
      const review = { observations: 0, untouched: 0, reviewed: 0, disputed: 0, final: 0, reports_final: 0 };
      const books = [];
      for (const s of withReport) {
        const t = targets.get(s.id);
        if (!t) continue;
        const o = bookReview(t, by);
        for (const k of ["observations", "untouched", "reviewed", "disputed", "final"]) review[k] += o[k];
        if (by.get(`book:${s.id}`)?.owner) review.reports_final++;
        books.push({ id: s.id, title: s.title, contradictions: s.conflicts?.contradiction ?? 0, ...o });
      }
      const bands = [0, 50, 60, 70, 80, 90].map((from, i, a) => ({ from, to: a[i + 1] ?? 101, count: 0 }));
      let unscored = 0;
      for (const s of withReport) {
        if (typeof s.score !== "number") unscored++;
        else bands.find((b) => s.score >= b.from && s.score < b.to).count++;
      }
      const relevance = withReport.reduce((m, s) => ((m[s.relevance ?? "unknown"] = (m[s.relevance ?? "unknown"] ?? 0) + 1), m), {});
      const conflicts = {};
      for (const s of withReport) for (const [k, v] of Object.entries(s.conflicts ?? {})) conflicts[k] = (conflicts[k] ?? 0) + v;
      const people = new Map();
      for (const r of latest.values()) {
        const p = people.get(r.reviewer.pubkey) ?? { label: r.reviewer.label, role: roleOf(store.config.access.users.find((u) => u.pubkey === r.reviewer.pubkey)) ?? r.reviewer.role, decided: 0, last_at: 0 };
        if (r.target_type === "claim" && r.decision !== "defer") p.decided++;
        p.last_at = Math.max(p.last_at, r.at ?? 0);
        people.set(r.reviewer.pubkey, p);
      }
      const scores = withReport.map((s) => s.score).filter((x) => typeof x === "number");
      return {
        sources: lib.sources.length,
        reports: withReport.length,
        unanalyzed: lib.sources.length - withReport.length,
        conflicts,
        relevance,
        alignment: { bands, unscored, median: scores.length ? scores.sort((a, b) => a - b)[Math.floor(scores.length / 2)] : null },
        review,
        awaiting_final_books: new Set(awaitingFinal(latest, targets).map((w) => w.book)).size,
        editors: [...people.values()].sort((a, b) => b.decided - a.decided).slice(0, 30),
        // Books where editors' work is most needed: unreviewed contradictions first, then most untouched observations.
        needs_review: books
          .filter((b) => b.untouched > 0)
          .sort((a, b) => (b.contradictions > 0) - (a.contradictions > 0) || b.untouched - a.untouched)
          .slice(0, 8),
      };
    },

    /** One row per author across the library, paged; the owner's "summary by author". */
    async "library.authors"(p) {
      const lib = needLib();
      const offset = int(p.offset, "offset", 0, 100_000, 0);
      const sort = oneOf(p.sort, "sort", ["name", "score", "contradictions", "pending"], "name");
      const targets = library.targets();
      const by = currentByTarget(latestAll(), targets);
      const authors = new Map();
      for (const s of lib.sources) {
        for (const name of s.authors?.length ? s.authors : ["(sin autor)"]) {
          const a = authors.get(name) ?? { name, books: 0, reports: 0, scores: [], contradictions: 0, observations: 0, untouched: 0, book_ids: [] };
          a.books++;
          a.book_ids.push(s.id); // ids are at most 64 characters; a page still holds at least one author
          if (s.has_report) {
            a.reports++;
            if (typeof s.score === "number") a.scores.push(s.score);
            a.contradictions += s.conflicts?.contradiction ?? 0;
            const t = targets.get(s.id);
            if (t) {
              const o = bookReview(t, by);
              a.observations += o.observations;
              a.untouched += o.untouched;
            }
          }
          authors.set(name, a);
        }
      }
      const rows = [...authors.values()].map(({ scores, ...a }) => ({
        ...a,
        score_avg: scores.length ? Math.round(scores.reduce((x, y) => x + y, 0) / scores.length) : null,
        score_min: scores.length ? Math.round(Math.min(...scores)) : null,
      }));
      const cmp = {
        name: (a, b) => norm(a.name).localeCompare(norm(b.name)),
        score: (a, b) => (a.score_avg ?? 999) - (b.score_avg ?? 999),
        contradictions: (a, b) => b.contradictions - a.contradictions,
        pending: (a, b) => b.untouched - a.untouched,
      };
      rows.sort((a, b) => cmp[sort](a, b) || cmp.name(a, b));
      return page(rows, offset);
    },

    /** Withdraw the caller's own decision on a target: it no longer counts, and the ledger keeps the history. */
    async "review.withdraw"(p, ctx) {
      needLib();
      const bookId = id(p.book, "book");
      const targetType = oneOf(p.target_type, "target_type", ["book", "claim"]);
      if (targetType === undefined) throw bad("target_type is required");
      const targetId = id(p.target_id, "target_id");
      const mine = latestOf(ledger.forBook(bookId)).get(`${ctx.sender}|${targetType}:${targetId}`);
      if (!mine) throw new RpcError("not_found", "you have no decision on that to withdraw");
      const role = roleOf(ctx.user);
      return ledger.append({
        bundle_id: library.currentId,
        book: bookId,
        target_type: targetType,
        target_id: targetId,
        target_hash: mine.target_hash,
        decision: "withdrawn",
        comment: "",
        final: role === "owner",
        reviewer: { pubkey: ctx.sender, label: ctx.user?.label ?? "", role },
      });
    },

    /** Remove the caller's own key from the allow list ("Desvincular este dispositivo"). */
    async "me.leave"(_p, ctx) {
      store.removeUser(ctx.sender);
      return { left: true };
    },

    async "review.submit"(p, ctx) {
      const b = needBook(p.book);
      const targetType = oneOf(p.target_type, "target_type", ["book", "claim"]);
      const targetId = id(p.target_id, "target_id");
      const targetHash = text(p.target_hash, "target_hash", 128);
      if (typeof targetHash !== "string") throw bad("target_hash is required");
      const decision = oneOf(p.decision, "decision", DECISIONS);
      if (decision === undefined) throw bad("decision is required");
      const comment = text(p.comment, "comment", 2000, "").trim();
      let current;
      if (targetType === undefined) throw bad("target_type is required");
      if (targetType === "book") {
        if (targetId !== b.id) throw bad("target_id must be the book id for a book decision");
        current = b.target_hash;
      } else {
        const c = b.claims.find((x) => x.id === targetId);
        if (!c) throw new RpcError("not_found", "no such claim in this book");
        current = c.target_hash;
      }
      if (current !== targetHash) throw new RpcError("stale", "the report changed since the page was loaded; reload and decide again");
      if ((decision === "disagree" || decision === "revise") && !comment) throw bad(`a comment is required for "${decision}"`);
      const role = roleOf(ctx.user);
      return ledger.append({
        bundle_id: library.currentId,
        book: b.id,
        target_type: targetType,
        target_id: targetId,
        target_hash: targetHash,
        decision,
        comment,
        final: role === "owner",
        reviewer: { pubkey: ctx.sender, label: ctx.user?.label ?? "", role },
      });
    },
  };

  function allowed(method, role) {
    return role === "owner" || (PERMISSIONS[method] ?? []).includes(role);
  }

  // Role gate around every method.
  return Object.fromEntries(
    Object.entries(methods).map(([name, fn]) => [
      name,
      async (params, ctx) => {
        if (!allowed(name, roleOf(ctx.user))) throw new RpcError("forbidden", "your role does not allow this");
        return fn(params, ctx);
      },
    ]),
  );
}

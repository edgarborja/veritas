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

export function createHandlers({ library, ledger }) {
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
    const latest = new Map();
    for (const r of ledger.forBook(bookId)) latest.set(`${r.reviewer.pubkey}|${r.target_type}:${r.target_id}`, r);
    return [...latest.values()].map((r) => ({ ...r, stale: current.get(`${r.target_type}:${r.target_id}`) !== r.target_hash }));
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

    async "library.list"(p) {
      const lib = needLib();
      const offset = int(p.offset, "offset", 0, 100_000, 0);
      const q = norm(text(p.q, "q", 100, ""));
      const relevance = text(p.relevance, "relevance", 20, "");
      const conflict = text(p.conflict, "conflict", 30, "");
      if (p.only_reports !== undefined && typeof p.only_reports !== "boolean") throw bad("only_reports must be true or false");
      const onlyReports = p.only_reports === true;
      const sort = oneOf(p.sort, "sort", ["title", "score", "conflicts", "relevance"], "title");
      const reviewedBy = new Map();
      for (const r of ledger.all()) reviewedBy.set(r.book, (reviewedBy.get(r.book) ?? 0) + 1);
      const rank = { very_high: 0, high: 1, moderate: 2, low: 3, unknown: 4 };
      const conflictsOf = (s) => Object.values(s.conflicts ?? {}).reduce((a, b) => a + b, 0);
      const by = {
        title: (a, b) => norm(a.title).localeCompare(norm(b.title)),
        score: (a, b) => (b.score ?? -1) - (a.score ?? -1),
        conflicts: (a, b) => (b.conflicts?.contradiction ?? 0) - (a.conflicts?.contradiction ?? 0) || conflictsOf(b) - conflictsOf(a),
        relevance: (a, b) => (rank[a.relevance ?? "unknown"] ?? 5) - (rank[b.relevance ?? "unknown"] ?? 5) || (b.score ?? -1) - (a.score ?? -1),
      };
      const rows = lib.sources
        .filter(
          (s) =>
            (!q || norm(`${s.title} ${s.original_title ?? ""} ${(s.authors ?? []).join(" ")} ${s.id}`).includes(q)) &&
            (!relevance || s.relevance === relevance) &&
            (!conflict || (s.conflicts?.[conflict] ?? 0) > 0) &&
            (!onlyReports || s.has_report),
        )
        .sort((a, b) => (a.has_report === b.has_report ? by[sort](a, b) : a.has_report ? -1 : 1));
      return page(rows.map((s) => ({ ...s, decisions: reviewedBy.get(s.id) ?? 0 })), offset);
    },

    async "book.get"(p) {
      const b = needBook(p.id);
      const { claims, conflicts, ...rest } = b;
      return { source: library.source(b.id), ...rest, counts: { claims: claims.length, conflicts: conflicts.length } };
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
      return { book: bookId, decisions: decisions(bookId).map((r) => ({ ...r, mine: r.reviewer.pubkey === ctx.sender })) };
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

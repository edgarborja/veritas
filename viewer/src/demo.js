// Demonstration mode (?demo): a pretend library that lives in this page and implements the contract of
// PROTOCOL.md over invented data, with simulated delay. Nothing leaves the browser and nothing is kept:
// reloading starts over.
//
//   ?demo                       as a reviewer (Marta)
//   ?demo&rol=responsable       as the owner (Andrés);  rol=lector  as a reader (Daniel)
//   ?demo&fallo=<caso>          sin-respuesta | guardar | vacia | enlace | sin-enlace | lento | pausa | cambio | permiso | error | observaciones
//   ?demo&rapido                almost no delay (used for screenshots)

import { BOOKS, FRAMEWORK, OBSERVATIONS, PLAIN_CLAIMS } from "./demo-data.js";

const DAY = 86_400_000;
const PEOPLE = {
  marta: { pubkey: "demo-marta", label: "Marta", role: "reviewer" },
  samuel: { pubkey: "demo-samuel", label: "Samuel", role: "reviewer" },
  andres: { pubkey: "demo-andres", label: "Andrés", role: "owner" },
  daniel: { pubkey: "demo-daniel", label: "Daniel", role: "reader" },
};
const ROLES = { revisor: "marta", revisora: "marta", responsable: "andres", propietario: "andres", lector: "daniel" };
const DEMO_TEXT_BLOCKS = 24;
const readingPlace = new Map(); // where the demo reader left off, per book
const RANK = { very_high: 0, high: 1, moderate: 2, low: 3 };

class DemoError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

export function createDemo(search) {
  const fault = search.get("fallo") ?? "";
  const fast = search.has("rapido");
  const me = PEOPLE[ROLES[search.get("rol")] ?? "marta"];
  const versions = new Map(BOOKS.map((b) => [b.id, 1]));
  const ledger = [];
  let clock = Date.now() - 30 * DAY;
  const tripped = new Set();

  const claimId = (i) => `A${String(i + 1).padStart(2, "0")}`;
  const hash = (book, target, version = versions.get(book)) => `demo-${book}-${target}-v${version}`;
  const byId = (id) => BOOKS.find((b) => b.id === id);
  const withReport = (id) => {
    const b = byId(id);
    if (!b || !b.obs) throw new DemoError("not_found");
    return b;
  };

  function conflicts(b) {
    return b.obs.map((key, i) => {
      const o = OBSERVATIONS[key];
      // The literal text of the book is optional: some observations carry it and others do not. A book in
      // another language only shows the excerpts written for it.
      const own = b.excerpts?.[key];
      const excerpt = own ?? ((b.language ?? "es") === "es" && o.excerpt ? { text: o.excerpt } : null);
      return {
        claim_id: claimId(i), class: o.class, statement: o.statement, flagged: o.flagged ?? null,
        excerpt: excerpt ? { text: excerpt.text, translation_es: excerpt.translation_es ?? null } : null, status_note: o.status_note ?? "", evidence_class: o.evidence_class,
        errors: o.errors, location: { printed_page: o.page, pdf_page: Number(o.page) + 14, epub_location: null },
        target_hash: hash(b.id, claimId(i)), passages: o.passages,
      };
    });
  }
  function claims(b) {
    const flagged = b.obs.map((key, i) => {
      const o = OBSERVATIONS[key];
      return {
        id: claimId(i), statement: o.statement, speaker: b.authors[0], stance: "asserted", importance: "central", claim_type: "biblical_theological",
        location: { printed_page: o.page, pdf_page: Number(o.page) + 14, epub_location: null }, evidence_class: o.evidence_class, review_status: "resolved",
        argument_validity: o.validity, conflict_class: o.class, treatment: o.treatment, treatment_note: "", narrowed: null,
        rationale: o.rationale, dissent: o.dissent ?? "", errors: o.errors, target_hash: hash(b.id, claimId(i)),
      };
    });
    const plain = PLAIN_CLAIMS.map((c, i) => ({
      id: claimId(b.obs.length + i), statement: c.statement, speaker: b.authors[0], stance: "asserted", importance: "supporting", claim_type: "exegetical",
      location: { printed_page: c.page, pdf_page: Number(c.page) + 14, epub_location: null }, evidence_class: c.evidence_class, review_status: "resolved",
      argument_validity: c.validity, conflict_class: "none", treatment: c.treatment, narrowed: null, rationale: "", dissent: "", errors: [],
      target_hash: hash(b.id, claimId(b.obs.length + i)),
    }));
    return [...flagged, ...plain];
  }

  function record(person, book, target, decision, comment = "", { daysAgo, version } = {}) {
    const b = byId(book);
    const isBook = target === "book";
    const id = isBook ? book : claimId(b.obs.indexOf(target));
    clock = daysAgo === undefined ? Date.now() : Date.now() - daysAgo * DAY;
    const rec = {
      bundle_id: "DEMO", book, target_type: isBook ? "book" : "claim", target_id: id, target_hash: hash(book, id, version),
      decision, comment, final: person.role === "owner", reviewer: { ...person }, at: clock,
    };
    ledger.push(rec);
    return rec;
  }

  // ---- seed: what people had already decided when the demonstration starts
  const { marta, samuel, andres } = PEOPLE;
  record(marta, "D-reino-entre", "confesion", "agree", "", { daysAgo: 21, version: 0 });
  record(marta, "D-reino-entre", "politico", "agree", "", { daysAgo: 6 });
  record(marta, "D-reino-entre", "prosperidad", "revise", "La observación acierta, pero el segundo pasaje habla del deseo de enriquecerse, no de la prosperidad en sí. Yo lo quitaría.", { daysAgo: 6 });
  record(marta, "D-reino-entre", "presente", "agree", "", { daysAgo: 5 });
  record(marta, "D-reino-entre", "predicacion", "defer", "", { daysAgo: 5 });
  record(marta, "D-reino-entre", "iglesia", "request_more_review", "No tengo el libro a mano para comprobar si el autor lo dice así.", { daysAgo: 5 });
  record(samuel, "D-reino-entre", "politico", "disagree", "Creo que el autor habla de participación cívica; no pretende definir el Reino.", { daysAgo: 4 });
  record(samuel, "D-reino-entre", "prosperidad", "agree", "", { daysAgo: 4 });
  record(samuel, "D-reino-entre", "predicacion", "request_more_review", "No estoy seguro de que Mateo 12 sea el pasaje adecuado.", { daysAgo: 4 });
  record(samuel, "D-ciudadanos", "alcance", "agree", "", { daysAgo: 3 });
  record(andres, "D-reino-entre", "prosperidad", "revise", "De acuerdo con Marta: conviene quitar el segundo pasaje.", { daysAgo: 2 });
  for (const [person, books] of [[marta, ["D-parabolas", "D-trono", "D-heraldos", "D-evangelio"]], [andres, ["D-trono"]]]) {
    for (const id of books) {
      const b = byId(id);
      b.obs.forEach((key, i) => record(person, id, key, i === 1 ? "revise" : i === 4 ? "disagree" : "agree", i === 1 || i === 4 ? "Nota de ejemplo." : "", { daysAgo: 12 }));
      record(person, id, "book", "agree", "", { daysAgo: 12 });
    }
  }

  // ---- views over the ledger
  const current = (r) => r.target_hash === hash(r.book, r.target_id);
  /** Latest decision per (person, target) for a book. */
  function latest(book) {
    const map = new Map();
    for (const r of ledger) {
      if (r.book !== book) continue;
      const key = `${r.reviewer.pubkey}|${r.target_type}:${r.target_id}`;
      if (r.decision === "withdrawn") map.delete(key); // a withdrawn decision counts as none
      else map.set(key, r);
    }
    return [...map.values()];
  }
  function mine(b, person = me) {
    if (!b.obs) return { status: "unanalyzed", observations: 0, decided: 0, deferred: 0, stale: 0, report_decision: null, report_stale: false };
    const own = latest(b.id).filter((r) => r.reviewer.pubkey === person.pubkey);
    const ids = new Set(b.obs.map((_, i) => claimId(i)));
    const onObs = own.filter((r) => r.target_type === "claim" && ids.has(r.target_id));
    const decided = onObs.filter((r) => current(r) && r.decision !== "defer").length;
    const deferred = onObs.filter((r) => current(r) && r.decision === "defer").length;
    const stale = onObs.filter((r) => !current(r)).length;
    const rep = own.find((r) => r.target_type === "book");
    const repOk = rep && current(rep) && rep.decision !== "defer";
    const status = !own.length ? "pending" : decided === b.obs.length && repOk ? "done" : "in_progress";
    return { status, observations: b.obs.length, decided, deferred, stale, report_decision: rep ? rep.decision : null, report_stale: !!rep && !current(rep) };
  }
  function awaiting(b) {
    if (!b.obs) return 0;
    const byTarget = new Map();
    for (const r of latest(b.id)) if (current(r)) byTarget.set(`${r.target_type}:${r.target_id}`, [...(byTarget.get(`${r.target_type}:${r.target_id}`) ?? []), r]);
    let n = 0;
    for (const list of byTarget.values()) {
      if (list.some((r) => r.reviewer.role === "owner" && r.decision !== "defer")) continue;
      const kinds = new Set(list.filter((r) => ["agree", "revise", "disagree"].includes(r.decision)).map((r) => r.decision));
      if (kinds.size > 1 || list.some((r) => r.decision === "request_more_review")) n++;
    }
    return n;
  }
  /** Review state of each observation of a book, across everyone's current decisions (PROTOCOL.md). */
  function bookReview(b) {
    const o = { observations: b.obs?.length ?? 0, untouched: 0, reviewed: 0, disputed: 0, final: 0 };
    if (!b.obs) return o;
    const all = latest(b.id).filter((r) => current(r) && r.target_type === "claim" && r.decision !== "defer");
    b.obs.forEach((_, i) => {
      const list = all.filter((r) => r.target_id === claimId(i));
      if (list.some((r) => r.reviewer.role === "owner")) o.final++;
      else if (!list.length) o.untouched++;
      else if (new Set(list.map((r) => r.decision)).size > 1 || list.some((r) => r.decision === "request_more_review")) o.disputed++;
      else o.reviewed++;
    });
    return o;
  }
  function row(b) {
    const counts = {};
    for (const key of b.obs ?? []) counts[OBSERVATIONS[key].class] = (counts[OBSERVATIONS[key].class] ?? 0) + 1;
    const r = {
      id: b.id, title: b.title, authors: b.authors, year: b.year, language: b.language ?? "es", state: b.obs ? "screening" : "deferred", group: null,
      has_report: !!b.obs, claims: b.obs ? b.obs.length + PLAIN_CLAIMS.length : 0, conflicts: counts, relevance: b.relevance, depth: b.obs ? "moderate" : null,
      mine: mine(b),
    };
    if (b.original_title) Object.assign(r, { original_title: b.original_title, title_source: b.title_source });
    if (b.other_editions) r.other_editions = b.other_editions;
    r.text_blocks = DEMO_TEXT_BLOCKS;
    if (b.obs) {
      r.target_hash = hash(b.id, b.id);
      // Like the real worker: what a library card shows without opening the book.
      const all = claims(b);
      const tally = (key, none) => all.reduce((o, c) => ((o[c[key] ?? none] = (o[c[key] ?? none] ?? 0) + 1), o), {});
      r.glance = { claims: all.length, evidence_classes: tally("evidence_class", "unresolved"), argument_validity: tally("argument_validity", "unknown"), full_reading: false };
    }
    if (me.role === "owner" && b.obs) Object.assign(r, { score: b.score, score_status: "draft" });
    return r;
  }
  const group = (r) => (r.mine.stale || r.mine.report_stale ? 0 : r.mine.status === "in_progress" ? 1 : r.mine.status === "pending" ? (r.conflicts.contradiction ? 2 : 3) : r.mine.status === "done" ? 4 : 5);
  const total = (r) => Object.values(r.conflicts).reduce((a, x) => a + x, 0);
  const nextOrder = (a, b) => group(a) - group(b) || (RANK[a.relevance] ?? 9) - (RANK[b.relevance] ?? 9) || total(b) - total(a);
  const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const page = (items, offset, size) => ({ items: items.slice(offset, offset + size), offset, next: offset + size < items.length ? offset + size : null, total: items.length });

  const methods = {
    info() {
      const role = me.role;
      const all = ["info", "library.summary", "library.list", "me.summary", "me.leave", "book.get", "book.details", "book.text", "book.place", "book.conflicts", "book.claims", "review.list", "review.submit", "review.withdraw"];
      if (role === "owner") all.push("library.overview", "library.authors");
      return {
        app: "veritas", name: "Biblioteca de ejemplo", version: "demo", protocol: 1, role, label: me.label,
        methods: role === "reader" ? all.filter((m) => !m.startsWith("review.submit") && m !== "review.withdraw" && m !== "book.text" && m !== "book.place") : all,
        library: fault === "vacia" ? null : { bundle_id: "DEMO", name: "Biblioteca de ejemplo", generated_at: new Date().toISOString(), notice: null, sources: BOOKS.length, reports: BOOKS.filter((b) => b.obs).length },
        framework: fault === "vacia" ? null : FRAMEWORK, time: Date.now(),
      };
    },
    "me.summary"() {
      const rows = BOOKS.map(row);
      const count = (s) => rows.filter((r) => r.mine.status === s).length;
      const open = rows.filter((r) => r.has_report && r.mine.status !== "done").sort(nextOrder);
      const res = {
        name: me.label, role: me.role,
        books: { done: count("done"), in_progress: count("in_progress"), pending: count("pending"), unanalyzed: count("unanalyzed") },
        stale_decisions: rows.reduce((a, r) => a + r.mine.stale + (r.mine.report_stale ? 1 : 0), 0),
        contradiction_books_open: rows.filter((r) => r.conflicts.contradiction && r.mine.status !== "done").length,
        next: me.role === "reader" ? null : (open[0] ?? null),
      };
      if (me.role === "owner") {
        const waits = BOOKS.map(awaiting);
        res.awaiting_final = waits.reduce((a, x) => a + x, 0);
        res.awaiting_final_books = waits.filter(Boolean).length;
      }
      return res;
    },
    "library.list"(p) {
      const q = norm(p.q);
      let rows = BOOKS.map(row).filter((r) => !q || norm(`${r.title} ${r.original_title ?? ""} ${r.authors.join(" ")}`).includes(q));
      if (p.tab === "pending") rows = rows.filter((r) => ["pending", "in_progress"].includes(r.mine.status));
      if (p.tab === "done") rows = rows.filter((r) => r.mine.status === "done");
      if (p.flag === "contradiction") rows = rows.filter((r) => r.conflicts.contradiction);
      if (p.flag === "stale") rows = rows.filter((r) => r.mine.stale || r.mine.report_stale);
      if (p.flag === "attention") rows = rows.filter((r) => awaiting(byId(r.id)) > 0);
      if (p.sort === "score") rows.sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
      else if (p.sort === "relevance") rows.sort((a, b) => (a.has_report === b.has_report ? (RANK[a.relevance] ?? 9) - (RANK[b.relevance] ?? 9) || norm(a.title).localeCompare(norm(b.title)) : a.has_report ? -1 : 1));
      else rows.sort(p.sort === "title" ? (a, b) => (a.has_report === b.has_report ? norm(a.title).localeCompare(norm(b.title)) : a.has_report ? -1 : 1) : nextOrder);
      return page(rows, p.offset ?? 0, 6);
    },
    "book.get"(p) {
      if (fault === "error") throw new DemoError("internal");
      const b = withReport(p.id);
      // Like the real worker: the header has the summary, thesis, warnings, ratings and totals; the rest is in book.details.
      const { summary, thesis, critical_warnings } = b.report;
      const all = claims(b);
      const tally = (key, none) => all.reduce((o, c) => ((o[c[key] ?? none] = (o[c[key] ?? none] ?? 0) + 1), o), {});
      const res = {
        id: b.id, source: row(b), target_hash: hash(b.id, b.id), report: { summary, thesis, critical_warnings },
        rubric: b.rubricIds.map((id, i) => ({ id, rating: b.ratings[i] })),
        indicators: { claims: all.length, observations: b.obs.length, conflict_classes: tally("conflict_class", "none"),
          evidence_classes: tally("evidence_class", "unresolved"), argument_validity: tally("argument_validity", "unknown") },
        score_status: "draft", relevance: b.relevance, depth: "moderate", policy_version: "demo", publisher: b.publisher ?? "Ediciones de ejemplo",
        coverage: { sections_read: ["Introducción", "Capítulo 1", "Capítulo 4", "Capítulo 8", "Capítulo 12"], notes: "Se leyeron la introducción y los capítulos 1, 4, 8 y 12: unas 70 de 260 páginas. Lo que el libro dice en el resto no se evaluó." },
        counts: { claims: b.obs.length + PLAIN_CLAIMS.length, conflicts: b.obs.length },
      };
      if (me.role === "owner") Object.assign(res, { score: b.score, rated_weight: 100 });
      return res;
    },
    "book.conflicts"(p) {
      if (fault === "observaciones") throw new DemoError("internal");
      return page(conflicts(withReport(p.id)), p.offset ?? 0, 4);
    },
    "book.claims": (p) => page(claims(withReport(p.id)), p.offset ?? 0, 8),
    "book.place"(p) {
      const b = BOOKS.find((x) => x.id === p.id);
      if (!b) throw new DemoError("not_found");
      const block = readingPlace.get(b.id) ?? null;
      return { id: b.id, blocks: DEMO_TEXT_BLOCKS, block, at: null };
    },
    // Invented placeholder text, so the reading view can be tried: it is not taken from any book.
    "book.text"(p) {
      const b = BOOKS.find((x) => x.id === p.id);
      if (!b) throw new DemoError("not_found");
      const saved = readingPlace.get(b.id) ?? null;
      const k = Math.min(Math.max(0, p.block ?? saved ?? 0), DEMO_TEXT_BLOCKS - 1);
      if (p.block !== undefined && p.remember !== false) readingPlace.set(b.id, k);
      const para = (n) => ({ id: `${b.id}-${n}`, kind: "paragraph", page: null, text: `Párrafo de ejemplo ${n + 1} de «${b.title}». Este texto es inventado para la demostración: en una biblioteca real aquí se lee el libro, una página cada vez, y la biblioteca recuerda dónde se quedó.` });
      const paras = [k % 4 === 0 ? { id: `${b.id}-h${k}`, kind: "heading", page: null, text: `Capítulo ${k / 4 + 1}` } : null, para(k * 3), para(k * 3 + 1), para(k * 3 + 2)].filter(Boolean);
      return { id: b.id, block: k, blocks: DEMO_TEXT_BLOCKS, pdf: [k + 10, k + 10], printed: [String(k + 1), String(k + 1)], paras, saved: p.block !== undefined ? k : saved };
    },
    "book.details"(p) {
      const b = withReport(p.id);
      const head = ["summary", "thesis", "critical_warnings"];
      const items = [
        ...Object.keys(b.report).filter((k) => !head.includes(k)).map((k) => ({ kind: "report", key: k, value: b.report[k] })),
        ...b.rubricIds.map((id) => ({ kind: "rubric", id, positive: "Evidencia de ejemplo a favor.", negative: "Evidencia de ejemplo en contra.", claim_ids: [] })),
      ];
      return page(items, p.offset ?? 0, 3);
    },
    "review.list"(p) {
      const all = latest(p.book).map((r) => ({ ...r, stale: !current(r), mine: r.reviewer.pubkey === me.pubkey }));
      // Paged like the real thing: the same `hidden` travels with every page.
      const paged = (decisions, hidden) => {
        const { items, offset, next, total } = page(decisions, p.offset ?? 0, 6);
        return { book: p.book, decisions: items, hidden, offset, next, total };
      };
      if (me.role === "owner") return paged(all, {});
      if (me.role === "reader") return paged(all.filter((r) => r.final), {});
      const decided = new Set(all.filter((r) => r.mine && !r.stale).map((r) => `${r.target_type}:${r.target_id}`));
      const hidden = {};
      const decisions = all.filter((r) => {
        const key = `${r.target_type}:${r.target_id}`;
        if (r.mine || decided.has(key)) return true;
        hidden[key] = (hidden[key] ?? 0) + 1;
        return false;
      });
      return paged(decisions, hidden);
    },
    "me.leave": () => ({ left: true }),
    "review.withdraw"(p) {
      if (me.role === "reader") throw new DemoError("forbidden");
      if (fault === "guardar") throw new DemoError("timeout");
      const mineNow = latest(p.book).find((r) => r.reviewer.pubkey === me.pubkey && r.target_type === p.target_type && r.target_id === p.target_id);
      if (!mineNow) throw new DemoError("not_found");
      const rec = { ...mineNow, decision: "withdrawn", comment: "", at: Date.now() };
      ledger.push(rec);
      return rec;
    },
    "library.overview"() {
      if (me.role !== "owner") throw new DemoError("forbidden");
      const withReport = BOOKS.filter((b) => b.obs);
      const review = { observations: 0, untouched: 0, reviewed: 0, disputed: 0, final: 0, reports_final: 0 };
      const books = withReport.map((b) => {
        const o = bookReview(b);
        for (const k of ["observations", "untouched", "reviewed", "disputed", "final"]) review[k] += o[k];
        if (latest(b.id).some((r) => r.target_type === "book" && r.reviewer.role === "owner" && current(r))) review.reports_final++;
        return { id: b.id, title: b.title, contradictions: b.obs.filter((k) => OBSERVATIONS[k].class === "contradiction").length, ...o };
      });
      const bands = [0, 50, 60, 70, 80, 90].map((from, i, a) => ({ from, to: a[i + 1] ?? 101, count: 0 }));
      for (const b of withReport) bands.find((x) => b.score >= x.from && b.score < x.to).count++;
      const scores = withReport.map((b) => b.score).sort((a, b) => a - b);
      const people = new Map();
      for (const b of BOOKS) {
        for (const r of latest(b.id)) {
          const p = people.get(r.reviewer.pubkey) ?? { label: r.reviewer.label, role: r.reviewer.role, decided: 0, last_at: 0 };
          if (r.target_type === "claim" && r.decision !== "defer") p.decided++;
          p.last_at = Math.max(p.last_at, r.at);
          people.set(r.reviewer.pubkey, p);
        }
      }
      return {
        sources: BOOKS.length, reports: withReport.length, unanalyzed: BOOKS.length - withReport.length,
        alignment: { bands, unscored: 0, median: scores[Math.floor(scores.length / 2)] ?? null },
        review, awaiting_final_books: BOOKS.filter((b) => awaiting(b) > 0).length,
        editors: [...people.values()].sort((a, b) => b.decided - a.decided),
        needs_review: books.filter((b) => b.untouched > 0).sort((a, b) => b.contradictions - a.contradictions || b.untouched - a.untouched).slice(0, 8),
      };
    },
    "library.authors"(p) {
      if (me.role !== "owner") throw new DemoError("forbidden");
      const authors = new Map();
      for (const b of BOOKS) {
        for (const name of b.authors) {
          const a = authors.get(name) ?? { name, books: 0, reports: 0, book_ids: [], scores: [], contradictions: 0, observations: 0, untouched: 0 };
          a.books++;
          a.book_ids.push(b.id);
          if (b.obs) {
            a.reports++;
            a.scores.push(b.score);
            a.contradictions += b.obs.filter((k) => OBSERVATIONS[k].class === "contradiction").length;
            const o = bookReview(b);
            a.observations += o.observations;
            a.untouched += o.untouched;
          }
          authors.set(name, a);
        }
      }
      const rows = [...authors.values()].map(({ scores, ...a }) => ({
        ...a, score_avg: scores.length ? Math.round(scores.reduce((x, y) => x + y, 0) / scores.length) : null, score_min: scores.length ? Math.round(Math.min(...scores)) : null,
      }));
      const byName = (a, b) => norm(a.name).localeCompare(norm(b.name));
      const cmp = { name: byName, score: (a, b) => (a.score_avg ?? 999) - (b.score_avg ?? 999), contradictions: (a, b) => b.contradictions - a.contradictions, pending: (a, b) => b.untouched - a.untouched };
      rows.sort((a, b) => (cmp[p.sort] ?? byName)(a, b) || byName(a, b));
      return page(rows, p.offset ?? 0, 10);
    },
    "review.submit"(p) {
      if (me.role === "reader" || fault === "permiso") throw new DemoError("forbidden");
      if (fault === "guardar") throw new DemoError("timeout");
      const b = withReport(p.book);
      if (fault === "cambio" && !tripped.has("cambio")) {
        tripped.add("cambio");
        versions.set(b.id, versions.get(b.id) + 1);
      }
      if (p.target_hash !== hash(b.id, p.target_id)) throw new DemoError("stale");
      if (["disagree", "revise"].includes(p.decision) && !String(p.comment ?? "").trim()) throw new DemoError("invalid_request");
      clock = Date.now();
      const rec = { bundle_id: "DEMO", book: b.id, target_type: p.target_type, target_id: p.target_id, target_hash: p.target_hash, decision: p.decision, comment: String(p.comment ?? "").trim(), final: me.role === "owner", reviewer: { ...me }, at: clock };
      ledger.push(rec);
      return rec;
    },
    pair: () => ({ status: fault === "enlace" ? "denied" : "approved" }),
  };

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  return {
    fault,
    workerName: "Biblioteca de ejemplo",
    async call(method, params = {}) {
      if (fault === "sin-respuesta") {
        await wait(fast ? 150 : 2500);
        throw new DemoError("timeout");
      }
      if (fault === "pausa" && !tripped.has(`pausa:${method}`)) {
        tripped.add(`pausa:${method}`);
        await wait(200);
        throw new DemoError("rate_limited");
      }
      await wait(fast ? 15 : fault === "lento" ? 6500 : 250 + Math.random() * 450);
      if (!methods[method]) throw new DemoError("unknown_method");
      if (fault === "vacia" && method !== "info" && method !== "pair") throw new DemoError("no_library");
      return structuredClone(methods[method](params));
    },
    lastStatus: async () => null,
  };
}

// The library a worker serves: one imported bundle (format "veritas-library-1"), kept in the worker's home
// directory, plus the history of bundles imported before it.
//
//   <home>/library/<bundle_id>/library.json
//   <home>/library/<bundle_id>/books/<source_id>.json
//   <home>/library/<bundle_id>/covers/<source_id>.jpg   optional cover thumbnail (row field `cover`)
//   <home>/library/<bundle_id>/text/<source_id>.json    optional text in blocks for the reading view (row `text_blocks`)
//
// A bundle is produced by an analysis pipeline (see BUNDLE.md) and imported by the owner with
// `veritas library import <dir>`. It is local data from the owner's machine, but it is still checked on import:
// a malformed bundle is refused whole, and nothing in it is ever treated as code or as a path to open.

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";

export const BUNDLE_FORMAT = "veritas-library-1";
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_FILE_BYTES = 8_000_000; // a book report with every evaluated claim (Pass 2 reaches ~2 MB); held in memory, served per item
const MAX_ITEM_BYTES = 19_000; // under LIMITS.maxPlaintextBytes, with room for the response envelope
const size = (v) => Buffer.byteLength(JSON.stringify(v));
// A cover travels alone in one message, base64-encoded (4/3 larger) inside the response envelope.
export const MAX_COVER_BYTES = 13_000;
const COVER_RE = /^[0-9a-f]{16,64}$/;

const isObj = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v, max = 100_000) => typeof v === "string" && v.length <= max;

const MAX_TEXT_BYTES = 16_000_000; // a whole book's text: read only when someone opens it
export const TEXT_FORMAT = "veritas-text-1";

function readJson(path, max = MAX_FILE_BYTES) {
  if (statSync(path).size > max) throw new Error(`${path}: file too large`);
  return JSON.parse(readFileSync(path, "utf8"));
}

// A book reaches the viewer in two parts, so that it fits in relay messages however long the report is:
//   book.get     → the header: the report's summary, thesis and warnings, the rubric ratings, and the book's totals
//                  (`indicators`), enough to judge the book at a glance;
//   book.details → the rest of the report and the reasons behind each rating, as a paged list.
// Claims and conflicts are paged on their own (book.claims, book.conflicts).
export const HEAD_REPORT = ["summary", "thesis", "critical_warnings"];

const tally = (items, key, none) => {
  const out = {};
  for (const x of items) {
    const k = x?.[key] ?? none;
    out[k] = (out[k] ?? 0) + 1;
  }
  return out;
};

/** The book's totals: how its evaluated claims and observations are distributed. Computed, never stored. */
export function indicators(book) {
  const claims = book.claims ?? [];
  return {
    claims: claims.length,
    observations: (book.conflicts ?? []).length,
    conflict_classes: tally(claims, "conflict_class", "none"),
    evidence_classes: tally(claims, "evidence_class", "unresolved"),
    argument_validity: tally(claims, "argument_validity", "unknown"),
  };
}

/**
 * What a library card shows without opening the book: the claims by biblical support and by strength of argument,
 * and whether the whole book was read. Small; computed when the bundle is first read.
 */
export function glance(book) {
  const ind = indicators(book);
  return { claims: ind.claims, evidence_classes: ind.evidence_classes, argument_validity: ind.argument_validity, full_reading: book.coverage?.full_reading === true };
}

/** Split a book file into its header and its paged details (see above). */
export function splitBook(book) {
  const { claims, conflicts, report = {}, rubric = [], ...rest } = book;
  const head = {
    ...rest,
    report: Object.fromEntries(HEAD_REPORT.filter((k) => report[k] !== undefined).map((k) => [k, report[k]])),
    rubric: rubric.map((d) => ({ id: d.id, rating: d.rating ?? null, ...(d.weight !== undefined ? { weight: d.weight } : {}) })),
    indicators: indicators(book),
    counts: { claims: (claims ?? []).length, conflicts: (conflicts ?? []).length },
  };
  const details = [
    ...Object.keys(report).filter((k) => !HEAD_REPORT.includes(k)).map((k) => ({ kind: "report", key: k, value: report[k] })),
    ...rubric.filter((d) => d.positive || d.negative || d.claim_ids?.length)
      .map((d) => ({ kind: "rubric", id: d.id, positive: d.positive ?? null, negative: d.negative ?? null, claim_ids: d.claim_ids ?? [] })),
  ];
  return { head, details };
}

/** Throws with a list of problems if the directory is not a valid bundle. Returns the parsed library.json. */
export function validateBundle(dir) {
  const problems = [];
  const lib = readJson(join(dir, "library.json"));
  if (lib.format !== BUNDLE_FORMAT) problems.push(`format must be ${BUNDLE_FORMAT}`);
  if (!isStr(lib.bundle_id, 64) || !ID_RE.test(lib.bundle_id)) problems.push("bundle_id missing or invalid");
  if (!isObj(lib.framework)) problems.push("framework missing");
  if (!Array.isArray(lib.sources)) problems.push("sources must be a list");
  const seen = new Set();
  for (const [i, s] of (lib.sources ?? []).entries()) {
    if (!isObj(s) || !isStr(s.id, 64) || !ID_RE.test(s.id)) {
      problems.push(`sources[${i}]: invalid id`);
      continue;
    }
    if (seen.has(s.id)) problems.push(`sources[${i}]: duplicate id ${s.id}`);
    seen.add(s.id);
    if (!isStr(s.title ?? "", 500)) problems.push(`${s.id}: title must be a string`);
    if (s.cover !== undefined && s.cover !== null) {
      const p = join(dir, "covers", `${s.id}.jpg`);
      if (!isStr(s.cover, 64) || !COVER_RE.test(s.cover)) problems.push(`${s.id}: cover must be a hex hash`);
      else if (!existsSync(p)) problems.push(`${s.id}: cover set but covers/${s.id}.jpg is missing`);
      else {
        const bytes = readFileSync(p);
        if (bytes.length > MAX_COVER_BYTES) problems.push(`${s.id}: cover is ${bytes.length} bytes; at most ${MAX_COVER_BYTES}`);
        else if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) problems.push(`${s.id}: cover is not a JPEG`);
        else if (!createHash("sha256").update(bytes).digest("hex").startsWith(s.cover)) problems.push(`${s.id}: cover hash differs from the file`);
      }
    }
    if (s.text_blocks !== undefined && s.text_blocks !== null) {
      const p = join(dir, "text", `${s.id}.json`);
      if (!Number.isInteger(s.text_blocks) || s.text_blocks < 1) problems.push(`${s.id}: text_blocks must be a positive integer`);
      else if (!existsSync(p)) problems.push(`${s.id}: text_blocks set but text/${s.id}.json is missing`);
      else {
        const t = readJson(p, MAX_TEXT_BYTES);
        if (t.format !== TEXT_FORMAT || t.id !== s.id || !Array.isArray(t.blocks)) problems.push(`${s.id}: text file is not ${TEXT_FORMAT} for this source`);
        else if (t.blocks.length !== s.text_blocks) problems.push(`${s.id}: text has ${t.blocks.length} blocks, the row says ${s.text_blocks}`);
        else
          for (const [k, b] of t.blocks.entries()) {
            if (!isObj(b) || !Array.isArray(b.paras) || !b.paras.every((x) => isObj(x) && isStr(x.text ?? "", 20_000))) {
              problems.push(`${s.id}: text block ${k} is malformed`);
              break;
            }
            if (size(b) > MAX_ITEM_BYTES - 1000) {
              problems.push(`${s.id}: text block ${k} is ${size(b)} bytes; at most ${MAX_ITEM_BYTES - 1000}`);
              break;
            }
          }
      }
    }
    if (s.has_report) {
      const p = join(dir, "books", `${s.id}.json`);
      if (!existsSync(p)) {
        problems.push(`${s.id}: has_report but books/${s.id}.json is missing`);
        continue;
      }
      const b = readJson(p);
      if (b.id !== s.id) problems.push(`${s.id}: book file id mismatch`);
      if (!isObj(b.report) || !Array.isArray(b.claims) || !Array.isArray(b.conflicts)) problems.push(`${s.id}: report, claims or conflicts missing`);
      if (!isStr(b.target_hash, 128)) problems.push(`${s.id}: target_hash missing`);
      for (const c of b.claims ?? []) if (!isStr(c.id, 64) || !ID_RE.test(c.id)) problems.push(`${s.id}: invalid claim id`);
      // Decisions bind to a claim's hash; an observation must carry the same hash as its claim, or every decision on
      // it would be refused as stale.
      const claimHash = new Map((b.claims ?? []).map((c) => [c.id, c.target_hash]));
      for (const k of b.conflicts ?? []) {
        if (!isStr(k.target_hash, 128)) problems.push(`${s.id}: observation ${k.claim_id} has no target_hash`);
        else if (claimHash.get(k.claim_id) !== k.target_hash) problems.push(`${s.id}: observation ${k.claim_id} hash differs from its claim's`);
      }
      // Each of these is sent alone in one relay message, so each must fit in one (book.get also carries the source row).
      const { head, details } = splitBook(b);
      head.__source = s;
      const { claims, conflicts } = b;
      for (const [what, item] of [["book header", head], ...details.map((d) => ["report part", d]), ...(conflicts ?? []).map((c) => ["conflict", c]), ...(claims ?? []).map((c) => ["claim", c])]) {
        if (size(item) > MAX_ITEM_BYTES) problems.push(`${s.id}: a ${what} is ${size(item)} bytes; at most ${MAX_ITEM_BYTES} fit in one message`);
      }
    }
  }
  if (problems.length) {
    const err = new Error(`invalid bundle:\n  ${problems.slice(0, 20).join("\n  ")}`);
    err.problems = problems;
    throw err;
  }
  return lib;
}

export class Library {
  #lib = null;
  #libId = null;
  #books = new Map();
  #targets = new Map();
  #targetsId = null;
  #text = null; // the last book opened for reading (one at a time: a book's text can be megabytes)
  #textKey = null;

  constructor(store) {
    this.store = store;
    this.root = join(store.home, "library");
  }

  /** Copy a validated bundle into the worker's home and make it current. */
  import(dir) {
    const lib = validateBundle(dir);
    mkdirSync(this.root, { recursive: true, mode: 0o700 });
    const dest = join(this.root, lib.bundle_id);
    rmSync(dest, { recursive: true, force: true });
    cpSync(dir, dest, { recursive: true });
    const entry = {
      bundle_id: lib.bundle_id,
      importedAt: Date.now(),
      generatedAt: lib.generated_at ?? null,
      sources: lib.sources.length,
      reports: lib.sources.filter((s) => s.has_report).length,
    };
    this.store.update((c) => {
      c.library = c.library ?? { current: null, history: [] };
      c.library.history = [...c.library.history.filter((h) => h.bundle_id !== lib.bundle_id), entry];
      c.library.current = lib.bundle_id;
    });
    return entry;
  }

  get currentId() {
    return this.store.config.library?.current ?? null;
  }

  get history() {
    return this.store.config.library?.history ?? [];
  }

  /** The current library.json, or null when nothing is imported. Re-read when the owner imports a new bundle. */
  get lib() {
    const id = this.currentId;
    if (!id) return null;
    if (this.#libId !== id) {
      this.#lib = readJson(join(this.root, id, "library.json"));
      this.#libId = id;
      this.#books.clear();
    }
    return this.#lib;
  }

  source(id) {
    if (typeof id !== "string" || !ID_RE.test(id)) return null;
    return this.lib?.sources.find((s) => s.id === id) ?? null;
  }

  book(id) {
    const s = this.source(id);
    if (!s || !s.has_report) return null;
    if (!this.#books.has(id)) {
      // The id was checked against the bundle's own list and the safe-id pattern, so this path stays inside it.
      this.#books.set(id, readJson(join(this.root, this.currentId, "books", `${id}.json`)));
      if (this.#books.size > 40) this.#books.delete(this.#books.keys().next().value);
    }
    return this.#books.get(id);
  }

  /**
   * Per-book review targets of the current bundle, read once per bundle: the report's hash and, for each
   * observation (a conflict), its claim id and hash. Lets per-reviewer progress be computed without opening books.
   */
  targets() {
    const id = this.currentId;
    if (!id) return new Map();
    if (this.#targetsId !== id) {
      const map = new Map();
      for (const s of this.lib.sources) {
        if (!s.has_report) continue;
        const b = readJson(join(this.root, id, "books", `${s.id}.json`));
        map.set(s.id, { report: b.target_hash, observations: new Map(b.conflicts.map((k) => [k.claim_id, k.target_hash])), glance: glance(b) });
      }
      this.#targets = map;
      this.#targetsId = id;
    }
    return this.#targets;
  }

  /** One block of a source's text, with the number of blocks, or null when the bundle has no text for it. */
  textBlock(id, k) {
    const s = this.source(id);
    if (!s?.text_blocks) return null;
    const key = `${this.currentId}/${s.id}`;
    if (this.#textKey !== key) {
      this.#text = readJson(join(this.root, this.currentId, "text", `${s.id}.json`), MAX_TEXT_BYTES);
      this.#textKey = key;
    }
    const blocks = this.#text.blocks;
    const n = Math.min(Math.max(0, k), blocks.length - 1);
    return { block: n, blocks: blocks.length, ...blocks[n] };
  }

  /** A source's cover thumbnail as base64, or null. The id was checked against the bundle's own list. */
  cover(id) {
    const s = this.source(id);
    if (!s?.cover) return null;
    const p = join(this.root, this.currentId, "covers", `${s.id}.jpg`);
    if (!existsSync(p)) return null;
    return { id: s.id, cover: s.cover, mime: "image/jpeg", data: readFileSync(p).toString("base64") };
  }

  /** Bundles on disk, for the CLI. */
  stored() {
    return existsSync(this.root) ? readdirSync(this.root).filter((d) => ID_RE.test(d)) : [];
  }
}

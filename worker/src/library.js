// The library a worker serves: one imported bundle (format "veritas-library-1"), kept in the worker's home
// directory, plus the history of bundles imported before it.
//
//   <home>/library/<bundle_id>/library.json
//   <home>/library/<bundle_id>/books/<source_id>.json
//
// A bundle is produced by an analysis pipeline (see BUNDLE.md) and imported by the owner with
// `veritas library import <dir>`. It is local data from the owner's machine, but it is still checked on import:
// a malformed bundle is refused whole, and nothing in it is ever treated as code or as a path to open.

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";

export const BUNDLE_FORMAT = "veritas-library-1";
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_FILE_BYTES = 2_000_000;
const MAX_ITEM_BYTES = 19_000; // under LIMITS.maxPlaintextBytes, with room for the response envelope
const size = (v) => Buffer.byteLength(JSON.stringify(v));

const isObj = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v, max = 100_000) => typeof v === "string" && v.length <= max;

function readJson(path) {
  if (statSync(path).size > MAX_FILE_BYTES) throw new Error(`${path}: file too large`);
  return JSON.parse(readFileSync(path, "utf8"));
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
      // Each of these is sent alone in one relay message, so each must fit in one.
      const { claims, conflicts, ...head } = b;
      for (const [what, item] of [["book header", head], ...(conflicts ?? []).map((c) => ["conflict", c]), ...(claims ?? []).map((c) => ["claim", c])]) {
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

  /** Bundles on disk, for the CLI. */
  stored() {
    return existsSync(this.root) ? readdirSync(this.root).filter((d) => ID_RE.test(d)) : [];
  }
}

// Append-only record of review decisions: <home>/reviews.jsonl, one JSON object per line.
//
// Each decision is bound to the exact version it judged (target_hash). When a newer bundle changes that report
// or claim, the decision is shown as stale instead of silently applying to different content. Nothing is ever
// rewritten or deleted here; a reviewer changes their mind by recording a newer decision.

import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { newId } from "../../shared/protocol.js";

export class Ledger {
  #cache = null;
  #size = -1;

  constructor(store, file = "reviews.jsonl") {
    this.path = join(store.home, file);
  }

  all() {
    if (!existsSync(this.path)) return [];
    const text = readFileSync(this.path, "utf8");
    if (text.length !== this.#size) {
      this.#cache = text.split("\n").filter(Boolean).map((l) => JSON.parse(l));
      this.#size = text.length;
    }
    return this.#cache;
  }

  append(record) {
    const entry = { id: newId(), at: Date.now(), ...record };
    appendFileSync(this.path, JSON.stringify(entry) + "\n", { mode: 0o600 });
    return entry;
  }

  forBook(bookId) {
    return this.all().filter((r) => r.book === bookId);
  }
}

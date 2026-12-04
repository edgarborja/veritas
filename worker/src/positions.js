// Where each person left off reading each book: <home>/positions.json, { "<pubkey>": { "<source id>": { block, at } } }.
// Small, rewritten whole (temporary file, then rename); nothing in it is secret beyond who read what.

import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export class Positions {
  #data = null;

  constructor(store, file = "positions.json") {
    this.path = join(store.home, file);
  }

  #load() {
    if (!this.#data) this.#data = existsSync(this.path) ? JSON.parse(readFileSync(this.path, "utf8")) : {};
    return this.#data;
  }

  get(pubkey, book) {
    return this.#load()[pubkey]?.[book] ?? null;
  }

  set(pubkey, book, block) {
    const data = this.#load();
    (data[pubkey] ??= {})[book] = { block, at: Date.now() };
    const tmp = `${this.path}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify(data), { mode: 0o600 });
    renameSync(tmp, this.path);
  }
}

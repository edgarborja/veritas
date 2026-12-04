// Worker configuration and key storage. Everything lives in one directory,
// readable only by the user who runs the worker:
//
//   ~/.veritas/config.json   settings, allowed users, invite hashes   (0600)
//   ~/.veritas/secret.key    the worker's Nostr secret key, hex       (0600)
//
// Set WORKER_HOME to use another directory (several workers on one machine,
// or a throwaway one for tests).

import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { createHash, randomBytes } from "node:crypto";
import { homedir } from "node:os";
import { join } from "node:path";
import { generateSecretKey, getPublicKey } from "nostr-tools/pure";
import { bytesToHex, hexToBytes } from "nostr-tools/utils";
import { APP, DEFAULT_RELAYS, ROLES } from "../../shared/protocol.js";

export const defaultHome = () => process.env.WORKER_HOME || join(homedir(), `.${APP.id}`);

const MAX_PENDING = 50;

export const sha256Hex = (text) => createHash("sha256").update(text).digest("hex");

export function defaultConfig() {
  return {
    version: 1,
    name: APP.name,
    relays: [...DEFAULT_RELAYS],
    viewerUrl: "",
    /** Publish a public "I am online" heartbeat. Off by default: it reveals that the worker exists. */
    publicStatus: false,
    access: { users: [], pending: [], invites: [] },
    limits: { requestsPerMinute: 60, strangerRequestsPerMinute: 10 },
  };
}

/** Reads and writes the config file. The CLI and the running worker both use it. */
export class Store {
  #mtime = 0;
  #config = null;

  constructor(home = defaultHome()) {
    this.home = home;
    this.configPath = join(home, "config.json");
    this.keyPath = join(home, "secret.key");
  }

  exists() {
    return existsSync(this.configPath) && existsSync(this.keyPath);
  }

  /** Create the directory, a new key and a default config. Refuses to overwrite a key. */
  init(overrides = {}) {
    mkdirSync(this.home, { recursive: true, mode: 0o700 });
    if (!existsSync(this.keyPath)) {
      writeFileSync(this.keyPath, bytesToHex(generateSecretKey()) + "\n", { mode: 0o600 });
    }
    this.save({ ...defaultConfig(), ...overrides });
  }

  secretKey() {
    return hexToBytes(readFileSync(this.keyPath, "utf8").trim());
  }

  pubkey() {
    return getPublicKey(this.secretKey());
  }

  /** Current config. Re-reads the file when it changed, so CLI edits reach a running worker. */
  get config() {
    const mtime = statSync(this.configPath).mtimeMs;
    if (!this.#config || mtime !== this.#mtime) {
      this.#config = JSON.parse(readFileSync(this.configPath, "utf8"));
      this.#mtime = mtime;
    }
    return this.#config;
  }

  /** Write to a temporary file, then rename: a crash never leaves half a config. */
  save(config) {
    const tmp = `${this.configPath}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify(config, null, 2) + "\n", { mode: 0o600 });
    renameSync(tmp, this.configPath);
    try {
      chmodSync(this.configPath, 0o600);
    } catch {
      /* Windows: file permissions come from the user profile directory instead */
    }
    this.#config = null;
  }

  update(fn) {
    const config = structuredClone(this.config);
    fn(config);
    this.save(config);
    return config;
  }

  // ---- access control ----

  findUser(pubkey) {
    return this.config.access.users.find((u) => u.pubkey === pubkey) ?? null;
  }

  /** Allow a key. A key approved by hand from the pending list is a reader unless a role is given. */
  /** Rename an allowed user (the name the worker shows, e.g. in decisions). False if there is no such user. */
  setLabel(pubkey, label) {
    let found = false;
    this.update((c) => {
      const u = c.access.users.find((x) => x.pubkey === pubkey);
      if (u) [u.label, found] = [cleanLabel(label), true];
    });
    return found;
  }

  addUser(pubkey, label = "", role = "reader") {
    const r = checkRole(role);
    this.update((c) => {
      c.access.pending = c.access.pending.filter((p) => p.pubkey !== pubkey);
      if (!c.access.users.some((u) => u.pubkey === pubkey)) {
        c.access.users.push({ pubkey, label: cleanLabel(label), role: r, addedAt: Date.now() });
      }
    });
  }

  setRole(pubkey, role) {
    const r = checkRole(role);
    let found = false;
    this.update((c) => {
      for (const u of c.access.users) if (u.pubkey === pubkey) ((u.role = r), (found = true));
    });
    return found;
  }

  removeUser(pubkey) {
    this.update((c) => {
      c.access.users = c.access.users.filter((u) => u.pubkey !== pubkey);
      c.access.pending = c.access.pending.filter((p) => p.pubkey !== pubkey);
    });
  }

  /** Remember a stranger who asked for access. Bounded: new requests push out the oldest. */
  addPending(pubkey, label = "") {
    this.update((c) => {
      c.access.pending = c.access.pending.filter((p) => p.pubkey !== pubkey);
      c.access.pending.push({ pubkey, label: cleanLabel(label), at: Date.now() });
      c.access.pending = c.access.pending.slice(-MAX_PENDING);
    });
  }

  /** Create a single-use invite. Only its hash is stored; the token is shown once. */
  createInvite({ label = "", ttlHours = 168, role = "reviewer" } = {}) {
    const r = checkRole(role);
    const token = randomBytes(24).toString("base64url");
    this.update((c) => {
      const now = Date.now();
      c.access.invites = c.access.invites.filter((i) => i.expiresAt > now);
      c.access.invites.push({ hash: sha256Hex(token), label: cleanLabel(label), role: r, expiresAt: now + ttlHours * 3600_000 });
    });
    return token;
  }

  /** True if the token matches an unexpired invite. The invite is consumed. */
  redeemInvite(token) {
    const hash = sha256Hex(String(token));
    const invite = this.config.access.invites.find((i) => i.hash === hash && i.expiresAt > Date.now());
    if (!invite) return null;
    this.update((c) => {
      c.access.invites = c.access.invites.filter((i) => i.hash !== hash);
    });
    return invite;
  }
}

/** Users created before roles existed are readers. */
export const roleOf = (user) => (user && ROLES.includes(user.role) ? user.role : "reader");

function checkRole(role) {
  if (!ROLES.includes(role)) throw new Error(`role must be one of ${ROLES.join(", ")}`);
  return role;
}

/** Labels come from strangers and end up in a terminal. Keep them short and printable. */
export const cleanLabel = (s) =>
  String(s ?? "")
    .replace(/[^\x20-\x7e -￿]/g, "")
    .slice(0, 64);

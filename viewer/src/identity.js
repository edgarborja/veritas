// This browser's Nostr identity.
//
// The secret key is generated here and never leaves the browser. It is stored
// in IndexedDB, encrypted with an AES-GCM key that the browser generates as
// non-extractable: page scripts can use that key but cannot read it, so a copy
// of the stored record alone is useless.
//
// What this does not protect against: anyone who can use this browser
// profile, a malicious extension, modified JavaScript from the web host, or
// another page served from the same origin (on *.github.io every project page
// of the same account shares the origin; prefer a domain used only for this).
//
// The database has a name of its own («veritas-identity») so another page on
// the same origin built from the same template cannot overwrite it. A key
// stored under the old generic name («identity») is moved over once.
//
// Clearing site data, or «Desvincular este dispositivo», deletes the identity.

import { generateSecretKey } from "nostr-tools/pure";

const DB = "veritas-identity";
const OLD_DB = "identity";
const STORE = "keys";

/** Open a database. With `create: false`, resolve to null instead of creating one that does not exist. */
function openDb(name, create = true) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(name, 1);
    let fresh = false;
    req.onupgradeneeded = () => {
      fresh = true;
      if (create) req.result.createObjectStore(STORE);
      else req.transaction.abort();
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => (fresh && !create ? resolve(null) : reject(req.error));
  });
}

function tx(db, mode, fn) {
  return new Promise((resolve, reject) => {
    const store = db.transaction(STORE, mode).objectStore(STORE);
    const req = fn(store);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** The record saved under the old database name, if any (and remove it from there). */
async function takeOld() {
  try {
    const old = await openDb(OLD_DB, false);
    if (!old) return null;
    if (!old.objectStoreNames.contains(STORE)) return old.close(), null;
    const saved = await tx(old, "readonly", (s) => s.get("device"));
    if (saved?.wrapKey && saved?.iv && saved?.ciphertext) {
      await tx(old, "readwrite", (s) => s.delete("device"));
      old.close();
      return saved;
    }
    old.close();
  } catch {
    /* no old identity to move */
  }
  return null;
}

/** Returns the secret key (Uint8Array), creating and storing one on first use. */
export async function loadOrCreateSecretKey() {
  const db = await openDb(DB);
  let saved = await tx(db, "readonly", (s) => s.get("device"));
  if (!saved) {
    saved = await takeOld();
    if (saved) await tx(db, "readwrite", (s) => s.put(saved, "device"));
  }
  if (saved) {
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: saved.iv }, saved.wrapKey, saved.ciphertext);
    return new Uint8Array(plain);
  }
  const sk = generateSecretKey();
  const wrapKey = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, wrapKey, sk);
  await tx(db, "readwrite", (s) => s.put({ wrapKey, iv, ciphertext }, "device"));
  return sk;
}

/** Delete this device's key: the next visit starts with a new one, which no library knows. */
export async function forgetIdentity() {
  try {
    const db = await openDb(DB);
    await tx(db, "readwrite", (s) => s.delete("device"));
    db.close();
  } catch {
    /* nothing stored */
  }
}

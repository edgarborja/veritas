// This browser's Nostr identity.
//
// The secret key is generated here and never leaves the browser. It is stored
// in IndexedDB, encrypted with an AES-GCM key that the browser generates as
// non-extractable: page scripts can use that key but cannot read it, so a copy
// of the stored record alone is useless.
//
// What this does not protect against: anyone who can use this browser
// profile, a malicious extension, or modified JavaScript from the web host.
// For a stronger identity, sign with a NIP-07 extension or ask for a
// passphrase (NIP-49); see docs/viewer.md in the guide.
//
// Clearing site data deletes the identity. The worker then has to approve the
// new key.

import { generateSecretKey } from "nostr-tools/pure";

const DB = "identity";
const STORE = "keys";

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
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

/** Returns the secret key (Uint8Array), creating and storing one on first use. */
export async function loadOrCreateSecretKey() {
  const db = await openDb();
  const saved = await tx(db, "readonly", (s) => s.get("device"));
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

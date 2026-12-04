// Cover thumbnails for library cards (`book.cover`, one per message).
//
// A cover is asked for only when its card comes into view, one request at a time so the library's own pages are not
// held back, and kept in this browser under its hash: the same cover is never asked for twice, and a new bundle with
// a changed cover has a new hash. Only JPEG and PNG are accepted, and only as data: URLs.

const PREFIX = "veritas:cover:";
const INDEX = "veritas:covers"; // localStorage: hashes kept, oldest first
const KEEP = 240;
const MIME = new Set(["image/jpeg", "image/png"]);

export function coverStore(app, storage = globalThis.localStorage) {
  const mem = new Map(); // hash -> data URL | null (no cover)
  const waiting = new Map(); // hash -> Promise
  const queue = [];
  let running = 0;

  const read = (hash) => {
    try {
      return storage?.getItem(PREFIX + hash) ?? null;
    } catch {
      return null;
    }
  };
  const write = (hash, url) => {
    try {
      const index = JSON.parse(storage.getItem(INDEX) ?? "[]").filter((h) => h !== hash);
      index.push(hash);
      while (index.length > KEEP) storage.removeItem(PREFIX + index.shift());
      storage.setItem(PREFIX + hash, url);
      storage.setItem(INDEX, JSON.stringify(index));
    } catch {
      // Storage full or unavailable: the cover is kept for this visit only.
    }
  };

  const pump = () => {
    while (running < 1 && queue.length) {
      const job = queue.shift();
      if (!job.wanted()) {
        job.resolve(undefined);
        waiting.delete(job.hash);
        continue;
      }
      running++;
      app.api
        .call("book.cover", { id: job.id }, { alive: job.wanted })
        .then(
          (r) => {
            const url = r && MIME.has(r.mime) && typeof r.data === "string" && /^[A-Za-z0-9+/=]+$/.test(r.data) ? `data:${r.mime};base64,${r.data}` : null;
            mem.set(job.hash, url);
            if (url) write(job.hash, url);
            job.resolve(url);
          },
          (err) => {
            if (err?.code === "not_found") mem.set(job.hash, null);
            job.resolve(undefined); // cancelled or failed: asked again next time the card is shown
          },
        )
        .finally(() => {
          running--;
          waiting.delete(job.hash);
          pump();
        });
    }
  };

  return {
    /** The cover's data URL; null when the book has none; undefined when it could not be fetched now. */
    get(row, wanted = () => true) {
      const hash = row?.cover;
      if (!hash || typeof hash !== "string" || !app.can("book.cover")) return Promise.resolve(null);
      if (mem.has(hash)) return Promise.resolve(mem.get(hash));
      const kept = read(hash);
      if (kept) {
        mem.set(hash, kept);
        return Promise.resolve(kept);
      }
      if (!waiting.has(hash)) {
        waiting.set(hash, new Promise((resolve) => queue.push({ id: row.id, hash, wanted, resolve })));
        pump();
      }
      return waiting.get(hash);
    },
  };
}

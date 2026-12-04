// A tiny Nostr relay for tests and local development. Not for production.
// It does what this template relies on from a real relay:
//   - forwards every valid event to matching live subscriptions
//   - stores nothing for ephemeral kinds (20000-29999)
//   - keeps only the newest event per (kind, pubkey, d) for addressable kinds (30000-39999)
//
//   node scripts/dev-relay.mjs [port]      default port 7777

import { WebSocketServer } from "ws";
import { matchFilters } from "nostr-tools/filter";
import { verifyEvent } from "nostr-tools/pure";
import { fileURLToPath } from "node:url";

export function startRelay(port = 0) {
  const stored = new Map(); // key -> event
  const sockets = new Map(); // ws -> Map(subId -> filters)
  const wss = new WebSocketServer({ port, host: "127.0.0.1" });
  const seen = []; // every accepted event, for tests

  const storageKey = (e) => {
    if (e.kind >= 20000 && e.kind < 30000) return null;
    if (e.kind >= 30000 && e.kind < 40000) return `${e.kind}:${e.pubkey}:${e.tags.find((t) => t[0] === "d")?.[1] ?? ""}`;
    return e.id;
  };

  wss.on("connection", (ws) => {
    const subs = new Map();
    sockets.set(ws, subs);
    ws.on("close", () => sockets.delete(ws));
    ws.on("message", (data) => {
      let msg;
      try {
        msg = JSON.parse(data.toString());
      } catch {
        return;
      }
      const [type, a, ...rest] = msg;
      if (type === "EVENT") {
        const event = a;
        if (!verifyEvent(event)) return ws.send(JSON.stringify(["OK", event?.id ?? "", false, "invalid: bad signature"]));
        seen.push(event);
        const key = storageKey(event);
        if (key) {
          const old = stored.get(key);
          if (!old || old.created_at <= event.created_at) stored.set(key, event);
        }
        ws.send(JSON.stringify(["OK", event.id, true, ""]));
        for (const [peer, peerSubs] of sockets) {
          for (const [subId, filters] of peerSubs) {
            if (matchFilters(filters, event)) peer.send(JSON.stringify(["EVENT", subId, event]));
          }
        }
      } else if (type === "REQ") {
        subs.set(a, rest);
        for (const event of stored.values()) {
          if (matchFilters(rest, event)) ws.send(JSON.stringify(["EVENT", a, event]));
        }
        ws.send(JSON.stringify(["EOSE", a]));
      } else if (type === "CLOSE") {
        subs.delete(a);
      }
    });
  });

  return new Promise((resolve) => {
    wss.on("listening", () => {
      const url = `ws://127.0.0.1:${wss.address().port}`;
      resolve({
        url,
        seen,
        /** Deliver an event to matching subscribers again, as a replaying attacker would. */
        replay(event) {
          for (const [peer, peerSubs] of sockets) {
            for (const [subId, filters] of peerSubs) {
              if (matchFilters(filters, event)) peer.send(JSON.stringify(["EVENT", subId, event]));
            }
          }
        },
        close: () => new Promise((done) => {
          for (const ws of sockets.keys()) ws.terminate();
          wss.close(done);
        }),
      });
    });
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const relay = await startRelay(Number(process.argv[2]) || 7777);
  console.log(`dev relay listening on ${relay.url}`);
}

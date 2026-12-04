#!/usr/bin/env node
// Command line for the worker. Run `veritas help` for the list.

import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";
import { APP, ROLES } from "../../shared/protocol.js";
import { buildPairingUrl, hexToNpub, normalizeRelayUrl, npubToHex } from "../../shared/pairing.js";
import { Store, roleOf } from "./config.js";
import { createHandlers } from "./handlers.js";
import { Ledger } from "./ledger.js";
import { Library } from "./library.js";
import { startWorker } from "./worker.js";

const HELP = `${APP.name} worker

  ${APP.id} init [--name <text>] [--relays <a,b>] [--viewer-url <url>]
  ${APP.id} start                         run in the foreground
  ${APP.id} pair [--invite] [--role <role>] [--label <text>] [--ttl <hours>]
                                          print a pairing link (with --invite: single-use access;
                                          role ${ROLES.join("|")}, default reviewer)
  ${APP.id} users                         list allowed users and pending requests
  ${APP.id} users add <npub> [--label <text>] [--role <role>]
  ${APP.id} users label <npub> <name>     rename an allowed user
  ${APP.id} users approve <npub> [--role <role>]     (default role: reader)
  ${APP.id} users role <npub> <role>
  ${APP.id} users remove <npub>
  ${APP.id} library import <bundle-dir>   validate a library bundle and make it current
  ${APP.id} library                       show the current library and earlier imports
  ${APP.id} relays [add|remove <url>]     restart the worker afterwards
  ${APP.id} viewer-url <url>              where the static viewer is hosted
  ${APP.id} public-status on|off          publish a public "online" heartbeat
  ${APP.id} identity                      show the worker's public key
  ${APP.id} service systemd|launchd|windows
                                          print what is needed to run at startup

Files are kept in ${"$"}WORKER_HOME, or ~/.${APP.id} when it is not set.`;

const { values: flags, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    name: { type: "string" },
    relays: { type: "string" },
    "viewer-url": { type: "string" },
    invite: { type: "boolean" },
    label: { type: "string" },
    ttl: { type: "string" },
    role: { type: "string" },
    help: { type: "boolean", short: "h" },
  },
});
const [command = "help", ...args] = positionals;
const store = new Store();

const fail = (msg) => {
  console.error(msg);
  process.exit(1);
};
const needInit = () => store.exists() || fail(`Not set up yet. Run: ${APP.id} init`);
const needPubkey = (input) => npubToHex(input ?? "") ?? fail("Expected an npub or a 64-character hex public key.");
const needRelay = (input) => normalizeRelayUrl(input ?? "") ?? fail(`Not a relay URL: ${input}`);
const log = (level, msg) => console.log(`${new Date().toISOString()} ${level.padEnd(5)} ${msg}`);

const needRole = (r) => (ROLES.includes(r) ? r : fail(`Role must be one of: ${ROLES.join(", ")}`));

function printPairing({ invite, role = flags.role ?? "reviewer" }) {
  const { config } = store;
  const token = invite
    ? store.createInvite({ label: flags.label, ttlHours: Number(flags.ttl) || 168, role: needRole(role) })
    : undefined;
  if (token) console.log(`Role granted by this invite: ${role}`);
  console.log(`Worker: ${hexToNpub(store.pubkey())}`);
  console.log(`Relays: ${config.relays.join(", ")}`);
  if (!config.viewerUrl) {
    console.log(`\nNo viewer URL yet. Set one to get a link:  ${APP.id} viewer-url https://<user>.github.io/<repo>/`);
    if (token) console.log(`Invite token (single use): ${token}`);
    return;
  }
  const url = buildPairingUrl(config.viewerUrl, {
    workerPubkey: store.pubkey(),
    relays: config.relays,
    name: config.name,
    invite: token,
  });
  console.log(`\n${token ? "Pairing link (single use, grants access)" : "Pairing link (no access granted)"}:\n${url}`);
}

const commands = {
  help() {
    console.log(HELP);
  },

  init() {
    if (store.exists()) fail(`Already set up in ${store.home}. Delete that directory to start over.`);
    const overrides = {};
    if (flags.name) overrides.name = flags.name.slice(0, 64);
    if (flags.relays) overrides.relays = flags.relays.split(",").map(needRelay);
    if (flags["viewer-url"]) overrides.viewerUrl = new URL(flags["viewer-url"]).toString();
    store.init(overrides);
    console.log(`Created ${store.home}\n`);
    printPairing({ invite: true, role: "owner" }); // the first link is the owner's
    console.log(`\nNext: ${APP.id} start`);
  },

  start() {
    needInit();
    log("info", `${APP.name} ${APP.version}, worker ${hexToNpub(store.pubkey())}`);
    const library = new Library(store);
    const handlers = createHandlers({ library, ledger: new Ledger(store) });
    if (!library.lib) log("warn", `no library loaded yet; run: ${APP.id} library import <bundle-dir>`);
    else log("info", `library ${library.currentId}: ${library.lib.sources.length} sources`);
    const worker = startWorker({ store, handlers, log });
    const stop = () => {
      log("info", "stopping");
      worker.stop();
      process.exit(0);
    };
    process.on("SIGINT", stop);
    process.on("SIGTERM", stop);
  },

  pair() {
    needInit();
    printPairing({ invite: !!flags.invite });
  },

  users() {
    needInit();
    const [action, who] = args;
    if (action === "add" || action === "approve") {
      const pubkey = needPubkey(who);
      const pending = store.config.access.pending.find((p) => p.pubkey === pubkey);
      const role = needRole(flags.role ?? "reader");
      store.addUser(pubkey, flags.label ?? pending?.label, role);
      return console.log(`Allowed ${hexToNpub(pubkey)} as ${role}`);
    }
    if (action === "role") {
      const pubkey = needPubkey(who);
      const role = needRole(args[2]);
      if (!store.setRole(pubkey, role)) fail("No such user.");
      return console.log(`${hexToNpub(pubkey)} is now ${role}`);
    }
    if (action === "label") {
      const pubkey = needPubkey(who);
      const label = args.slice(2).join(" ").trim();
      if (!label) fail("Give the new name.");
      if (!store.setLabel(pubkey, label)) fail("No such user.");
      return console.log(`${hexToNpub(pubkey)} is now called ${store.findUser(pubkey).label}`);
    }
    if (action === "remove") {
      store.removeUser(needPubkey(who));
      return console.log("Removed.");
    }
    const { users, pending, invites } = store.config.access;
    console.log(`Allowed (${users.length}):`);
    for (const u of users) console.log(`  ${hexToNpub(u.pubkey)}  ${roleOf(u).padEnd(8)}  ${u.label}`);
    console.log(`Pending (${pending.length}):`);
    for (const p of pending) console.log(`  ${hexToNpub(p.pubkey)}  ${p.label}`);
    console.log(`Unused invites: ${invites.filter((i) => i.expiresAt > Date.now()).length}`);
  },

  library() {
    needInit();
    const library = new Library(store);
    if (args[0] === "import") {
      if (!args[1]) fail(`Usage: ${APP.id} library import <bundle-dir>`);
      try {
        const e = library.import(args[1]);
        console.log(`Imported ${e.bundle_id}: ${e.sources} sources, ${e.reports} reports. A running worker uses it from the next request.`);
      } catch (err) {
        fail(String(err.message || err));
      }
      return;
    }
    if (args[0]) fail(`Unknown: library ${args[0]}`);
    const lib = library.lib;
    console.log(lib ? `Current: ${lib.bundle_id}  ${lib.name}  (${lib.sources.length} sources, generated ${lib.generated_at})` : "No library imported.");
    for (const h of library.history) console.log(`  ${h.bundle_id}  imported ${new Date(h.importedAt).toISOString()}  ${h.reports}/${h.sources} reports`);
  },

  relays() {
    needInit();
    const [action, url] = args;
    if (action === "add") store.update((c) => void (c.relays = [...new Set([...c.relays, needRelay(url)])]));
    else if (action === "remove") store.update((c) => void (c.relays = c.relays.filter((r) => r !== needRelay(url))));
    for (const r of store.config.relays) console.log(r);
    if (action) console.log("Restart the worker to apply.");
  },

  "viewer-url"() {
    needInit();
    if (!args[0]) return console.log(store.config.viewerUrl || "(not set)");
    const url = new URL(args[0]);
    if (url.protocol !== "https:" && url.hostname !== "localhost" && url.hostname !== "127.0.0.1") {
      fail("The viewer must be served over https (http is accepted for localhost only).");
    }
    store.update((c) => void (c.viewerUrl = url.toString()));
    console.log(`Viewer URL set to ${url}`);
  },

  "public-status"() {
    needInit();
    if (args[0] !== "on" && args[0] !== "off") fail("Expected on or off.");
    store.update((c) => void (c.publicStatus = args[0] === "on"));
    console.log(`Public status heartbeat ${args[0]}.`);
  },

  identity() {
    needInit();
    console.log(hexToNpub(store.pubkey()));
    console.log(store.pubkey());
  },

  service() {
    const node = process.execPath;
    const cli = fileURLToPath(import.meta.url);
    const env = process.env.WORKER_HOME ? store.home : null;
    const kind = args[0];
    if (kind === "systemd") {
      console.log(`# Save as ~/.config/systemd/user/${APP.id}.service, then:
#   systemctl --user daemon-reload
#   systemctl --user enable --now ${APP.id}
#   loginctl enable-linger "$USER"      # keep it running when you are logged out
#   journalctl --user -u ${APP.id} -f   # logs
[Unit]
Description=${APP.name}
After=network-online.target
Wants=network-online.target

[Service]
ExecStart=${node} ${cli} start
${env ? `Environment=WORKER_HOME=${env}\n` : ""}Restart=always
RestartSec=5
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=default.target`);
    } else if (kind === "launchd") {
      const label = `org.example.${APP.id}`;
      console.log(`<!-- Save as ~/Library/LaunchAgents/${label}.plist, then:
     launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/${label}.plist
     tail -f ~/Library/Logs/${APP.id}.log -->
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>${label}</string>
  <key>ProgramArguments</key>
  <array><string>${node}</string><string>${cli}</string><string>start</string></array>
${env ? `  <key>EnvironmentVariables</key><dict><key>WORKER_HOME</key><string>${env}</string></dict>\n` : ""}  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardOutPath</key><string>${homedir()}/Library/Logs/${APP.id}.log</string>
  <key>StandardErrorPath</key><string>${homedir()}/Library/Logs/${APP.id}.log</string>
</dict>
</plist>`);
    } else if (kind === "windows") {
      console.log(`# Run in PowerShell. Starts the worker at logon and restarts it if it exits.
$action  = New-ScheduledTaskAction -Execute "${node}" -Argument '"${cli}" start'
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$settings = New-ScheduledTaskSettingsSet -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) \`
  -ExecutionTimeLimit ([TimeSpan]::Zero) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
Register-ScheduledTask -TaskName "${APP.id}" -Action $action -Trigger $trigger -Settings $settings
Start-ScheduledTask -TaskName "${APP.id}"
# Remove with: Unregister-ScheduledTask -TaskName "${APP.id}" -Confirm:$false`);
    } else {
      fail("Expected systemd, launchd or windows.");
    }
  },
};

if (flags.help || !Object.hasOwn(commands, command)) commands.help();
else commands[command]();

// Build both halves into dist/.
//
//   dist/viewer/   the static site to publish (index.html, style.css, app.js)
//   dist/worker/   the worker as one file: node veritas.mjs start

import { build } from "esbuild";
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { APP } from "../shared/protocol.js";

const root = new URL("..", import.meta.url).pathname;
rmSync(`${root}dist`, { recursive: true, force: true });
mkdirSync(`${root}dist/viewer`, { recursive: true });

await build({
  entryPoints: [`${root}viewer/src/main.js`],
  outfile: `${root}dist/viewer/app.js`,
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2022",
  minify: true,
  sourcemap: true,
});
cpSync(`${root}viewer/index.html`, `${root}dist/viewer/index.html`);
cpSync(`${root}viewer/style.css`, `${root}dist/viewer/style.css`);
// GitHub Pages runs Jekyll unless this file exists. Jekyll skips files that start with "_".
writeFileSync(`${root}dist/viewer/.nojekyll`, "");

await build({
  entryPoints: [`${root}worker/src/cli.js`],
  outfile: `${root}dist/worker/${APP.id}.mjs`,
  bundle: true,
  format: "esm",
  platform: "node",
  target: "node22",
  external: ["bufferutil", "utf-8-validate"], // optional native add-ons of ws; it works without them
});

console.log(`built dist/viewer and dist/worker/${APP.id}.mjs`);

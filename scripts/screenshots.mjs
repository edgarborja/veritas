// Capturas de pantalla del visor en modo demostración (?demo): solo datos inventados, nunca una biblioteca real.
//
// Playwright no es una dependencia del proyecto. Para usar este script:
//   1. npm run build && node scripts/serve.mjs            (en otra terminal)
//   2. en cualquier carpeta que tenga playwright-core instalado (npm i playwright-core; npx playwright install chromium):
//        node /ruta/a/veritas/scripts/screenshots.mjs [filtro|all] [desktop,tablet,phone]
//      OUT=carpeta   dónde dejar los PNG (por defecto ./capturas)
//      BASE=url      dónde está servido el visor (por defecto http://localhost:5173/)
//      CHROME=ruta   ejecutable de Chromium, si no se quiere el de Playwright
//      SCALE=1       densidad de píxeles (por defecto 2 en tableta y teléfono); con 1 los archivos pesan mucho menos
//
// Cada escena comprueba además que no haya errores de consola, violaciones de la CSP ni desbordamiento
// horizontal. La escena «40-impresion» guarda el informe impreso como PDF.

import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const { chromium } = createRequire(`${process.cwd()}/`)("playwright-core");
const OUT = resolve(process.env.OUT || "capturas");
const BASE = process.env.BASE || "http://localhost:5173/";
mkdirSync(OUT, { recursive: true });

const SIZES = { desktop: [1280, 800], tablet: [834, 1112], phone: [390, 844] };
const filter = process.argv[2] && process.argv[2] !== "all" ? process.argv[2] : "";
const sizes = (process.argv[3] || "desktop,tablet,phone").split(",");

// En la demostración, Marta lleva así «El Reino entre nosotros»:
// 1 decidida · 2 decidida con nota · 3 decidida · 4 el análisis cambió · 5 para después · 6 otra opinión pedida · 7-9 sin ver
const B1 = "D-reino-entre";
const OPEN = `#/libro/${B1}/revisar/7`;
const go = (q, hash = "") => (p) => p.goto(`${BASE}?demo&rapido${q}${hash}`);
const settle = (p, ms = 350) => p.waitForTimeout(ms);
const choice = (n) => `.choice:nth-child(${n})`;

const S = [
  ["01-bienvenida", { welcome: true }, go(""), (p) => p.waitForSelector(".welcome h1")],
  ["02-inicio", {}, go("", "#/"), (p) => p.waitForSelector(".next-card")],
  ["02b-inicio-responsable", {}, go("&rol=responsable", "#/"), (p) => p.waitForSelector(".next-card")],
  ["03-biblioteca", { full: true }, go("", "#/biblioteca"), async (p) => { await p.waitForSelector(".book"); await settle(p, 600); }],
  ["03b-biblioteca-todos", { full: true }, go("", "#/biblioteca"), async (p) => { await p.waitForSelector(".book"); await p.click('[data-tab="all"]'); await settle(p, 900); for (const d of await p.$$("details.fold")) await d.evaluate((e) => (e.open = true)); }],
  ["03c-biblioteca-contradicciones", {}, go("", "#/biblioteca/contradicciones"), async (p) => { await p.waitForSelector(".book"); await settle(p, 400); }],
  ["03d-biblioteca-sin-resultados", {}, go("", "#/biblioteca"), async (p) => { await p.waitForSelector(".book"); await p.fill("#q", "agustín"); await p.waitForSelector(".list-status .state"); }],
  ["03e-biblioteca-lector", {}, go("&rol=lector", "#/biblioteca"), async (p) => { await p.waitForSelector(".book"); await settle(p, 600); }],
  ["04-ficha", { full: true }, go("", `#/libro/${B1}`), async (p) => { await p.waitForSelector(".review-card .btn"); await settle(p, 400); }],
  ["04b-ficha-mas", { full: true }, go("&rol=responsable", `#/libro/${B1}`), async (p) => { await p.waitForSelector(".review-card .btn"); await p.click(".more-book > summary"); await p.click(".claims > summary"); await p.waitForSelector(".claim-list li"); await p.click(".claim-list li summary"); }],
  ["05-observacion", {}, go("", OPEN), async (p) => { await p.waitForSelector(".choices"); await settle(p); }],
  ["05a-observacion-texto-del-libro", { full: true }, go("", "#/libro/D-venga/revisar/1"), async (p) => { await p.waitForSelector(".choices"); await p.click(".excerpt > summary"); await settle(p); }],
  ["05b-observacion-pasajes", {}, go("", `#/libro/${B1}/revisar/3`), async (p) => { await p.waitForSelector(".decide"); await p.click(".passage.folded summary"); await p.evaluate(() => document.querySelector(".passage.folded").scrollIntoView({ block: "center" })); await settle(p); }],
  ["06-observacion-nota", {}, go("", OPEN), async (p) => { await p.waitForSelector(".choices"); await p.click(choice(2)); await p.waitForSelector("textarea"); await settle(p); }],
  ["06b-observacion-nota-escrita", {}, go("", OPEN), async (p) => { await p.waitForSelector(".choices"); await p.click(choice(3)); await p.fill("textarea", "El libro avisa en la página siguiente de que existe la otra traducción."); await settle(p); }],
  ["06c-pedir-otra-opinion", {}, go("", OPEN), async (p) => { await p.waitForSelector(".choices"); await p.click('[data-focus="out-request"]'); await p.waitForSelector("textarea"); await settle(p); }],
  ["07-guardado-deshacer", {}, go("", OPEN), async (p) => { await p.waitForSelector(".choices"); await p.click(choice(1)); await p.waitForSelector(".toast"); await settle(p, 500); }],
  ["07b-decidir-despues", {}, go("", OPEN), async (p) => { await p.waitForSelector(".choices"); await p.click('[data-focus="out-defer"]'); await p.waitForSelector(".toast"); await settle(p, 500); }],
  ["08-observacion-analisis-actualizado", {}, go("", `#/libro/${B1}/revisar/4`), async (p) => { await p.waitForSelector(".strip"); await settle(p); }],
  ["09-observacion-decidida", {}, go("", `#/libro/${B1}/revisar/2`), async (p) => { await p.waitForSelector(".mine"); await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await settle(p); }],
  ["09b-observacion-para-despues", {}, go("", `#/libro/${B1}/revisar/5`), async (p) => { await p.waitForSelector(".mine"); await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await settle(p); }],
  ["10-razonamiento", {}, go("", `#/libro/${B1}/revisar/1`), async (p) => { await p.waitForSelector(".reasoning"); await p.click(".reasoning > summary"); await p.waitForSelector(".reasoning .codes"); await settle(p, 500); await p.evaluate(() => document.querySelector(".reasoning").scrollIntoView({ block: "start" })); await settle(p); }],
  ["11-cierre-pregunta", {}, go("", "#/libro/D-jardin/revisar/1"), async (p) => { await p.waitForSelector(".choices"); await p.click(choice(1)); await p.waitForSelector(".close-report .choices"); await p.click(".toast-close"); await settle(p); }],
  ["11b-cierre-terminado", {}, go("", "#/libro/D-heraldos/cierre"), async (p) => { await p.waitForSelector(".close-finish .btn"); await settle(p); }],
  ["11c-cierre-quedan", {}, go("", `#/libro/${B1}/cierre`), async (p) => { await p.waitForSelector(".close-summary .btn"); await settle(p); }],
  ["11d-cierre-para-despues", {}, go("", "#/libro/D-jardin/revisar/1"), async (p) => { await p.waitForSelector(".choices"); await p.click('[data-focus="out-defer"]'); await p.waitForSelector(".close-report .choices"); await p.click(".toast-close"); await settle(p); }],
  ["12-ayuda", { sheet: true }, go("", "#/"), async (p) => { await p.waitForSelector(".next-card"); await p.click(".who"); await p.waitForSelector(".sheet"); await settle(p, 400); }],
  ["12b-ayuda-avance", {}, go("", "#/"), async (p) => { await p.waitForSelector(".next-card"); await p.click(".who"); await p.waitForSelector(".sheet"); await p.evaluate(() => document.querySelector(".legend").scrollIntoView({ block: "center" })); await settle(p, 400); }],
  ["14-panorama", { full: true }, go("&rol=responsable", "#/panorama"), async (p) => { await p.waitForSelector(".authors tbody tr"); await settle(p, 500); }],
  ["14b-panorama-autor", { full: true }, go("&rol=responsable", "#/panorama"), async (p) => { await p.waitForSelector(".authors tbody tr"); await p.click(".author-name >> nth=2"); await p.waitForSelector(".author-books .book"); await settle(p); }],
  ["14c-biblioteca-por-valoracion", {}, go("&rol=responsable", "#/panorama"), async (p) => { await p.waitForSelector(".ov-card .bands"); await p.click("#ov-align ~ p .arrow-link"); await p.waitForSelector(".book-state.score"); await settle(p, 500); }],
  ["15-retirar-decision", {}, go("", `#/libro/${B1}/revisar/2`), async (p) => { await p.waitForSelector(".mine"); await p.click('[data-focus="withdraw"]'); await p.waitForSelector(".withdraw"); await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await settle(p); }],
  ["15b-decision-retirada", {}, go("", `#/libro/${B1}/revisar/2`), async (p) => { await p.waitForSelector(".mine"); await p.click('[data-focus="withdraw"]'); await p.click('[data-focus="withdraw-yes"]'); await p.waitForSelector(".choices"); await p.waitForSelector(".toast"); await settle(p); }],
  ["15c-retirar-informe", {}, go("", "#/libro/D-heraldos/cierre"), async (p) => { await p.waitForSelector(".close-report .mine"); await p.click('[data-focus="withdraw"]'); await p.click('[data-focus="withdraw-yes"]'); await p.waitForSelector(".close-report .choices"); await settle(p); }],
  ["16-ayuda-datos-tecnicos", {}, go("", "#/"), async (p) => { await p.waitForSelector(".next-card"); await p.click(".who"); await p.waitForSelector(".sheet"); await p.click(".sheet .tech > summary"); await settle(p, 700); const box = await p.locator(".sheet .tech code").first().boundingBox(); const vh = p.viewportSize().height; if (!box || box.y < 0 || box.y + 24 > vh) throw new Error("technical details opened out of view"); }],
  ["16b-sin-respuesta-datos-tecnicos", {}, go("&fallo=sin-respuesta"), async (p) => { await p.waitForSelector(".gate .btn"); const has = await p.$(".gate .tech > summary"); if (has) { await has.click(); await settle(p, 500); if (!(await p.evaluate(() => document.querySelector(".gate .tech").open))) throw new Error("technical details did not open"); } }],
  ["17-ficha-otras-ediciones", {}, go("", "#/libro/D-ciudadanos"), async (p) => { await p.waitForSelector(".book-editions"); await settle(p); }],
  ["13-lector-observacion", {}, go("&rol=lector", `#/libro/${B1}/revisar/2`), async (p) => { await p.waitForSelector(".decide-detail .others"); await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await settle(p); }],
  ["13b-responsable-observacion", {}, go("&rol=responsable", `#/libro/${B1}/revisar/1`), async (p) => { await p.waitForSelector(".choices"); await p.click(".peek summary"); await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await settle(p); }],
  ["20-estado-abriendo", { welcome: true }, (p) => p.goto(`${BASE}?demo&fallo=lento`), (p) => p.waitForSelector(".pulse")],
  ["21-estado-sin-respuesta", {}, go("&fallo=sin-respuesta"), async (p) => { await p.waitForSelector(".gate .btn"); await settle(p, 300); }],
  ["22-estado-enlace-usado", {}, go("&fallo=enlace"), (p) => p.waitForSelector(".gate h1")],
  ["23-estado-sin-enlace", {}, go("&fallo=sin-enlace"), (p) => p.waitForSelector(".gate-foot")],
  ["24-estado-biblioteca-vacia", {}, go("&fallo=vacia"), (p) => p.waitForSelector(".gate .btn")],
  ["25-estado-no-se-pudo-guardar", {}, go("&fallo=guardar", OPEN), async (p) => { await p.waitForSelector(".choices"); await p.click(choice(1)); await p.waitForSelector(".toast.warn", { timeout: 20000 }); await p.click(".toast-action:nth-of-type(2)"); await p.waitForSelector(".strip.warn"); await settle(p); }],
  ["26-estado-cargando", {}, (p) => p.goto(`${BASE}?demo&fallo=lento#/libro/${B1}`), async (p) => { await p.waitForSelector(".skeleton", { timeout: 15000 }); await settle(p, 4300); }],
  ["27-estado-analisis-actualizado-al-guardar", {}, go("&fallo=cambio", OPEN), async (p) => { await p.waitForSelector(".choices"); await p.click(choice(1)); await p.waitForFunction(() => document.querySelector(".toast-text")?.textContent.includes("actualizarse"), null, { timeout: 20000 }); await settle(p, 400); }],
  ["28-estado-libro-no-encontrado", {}, go("", "#/libro/no-existe"), (p) => p.waitForSelector(".state")],
  ["29-estado-sin-permiso", {}, go("&fallo=permiso", OPEN), async (p) => { await p.waitForSelector(".choices"); await p.click(choice(1)); await p.waitForSelector(".toast.warn", { timeout: 20000 }); await settle(p, 300); }],
  ["30-libro-sin-observaciones", {}, go("", "#/libro/D-cartas"), async (p) => { await p.waitForSelector(".review-card .btn"); await settle(p, 300); }],
  ["31-estado-observaciones-no-cargan", {}, go("&fallo=observaciones", `#/libro/${B1}/revisar/1`), async (p) => { await p.waitForSelector(".state .btn"); await settle(p, 300); }],
  ["32-poca-altura", { viewport: [844, 390] }, go("", OPEN), async (p) => { await p.waitForSelector(".choices"); await settle(p); }],
];

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
let problems = 0;
const watch = (p) => {
  const errors = [];
  p.on("console", (m) => ["error", "warning"].includes(m.type()) && errors.push(m.text()));
  p.on("pageerror", (e) => errors.push(String(e)));
  return errors;
};
const report = (name, size, errors) => {
  if (errors.length) { problems++; console.log(`✗ ${name} ${size}:`, errors); } else console.log(`✓ ${name} ${size}`);
};
const welcomed = () => sessionStorage.setItem("veritas:demo:flags", '{"welcomed":true}');

for (const size of sizes) {
  for (const [name, opt, open, ready] of S) {
    if (filter && !filter.split(",").some((f) => name.includes(f))) continue;
    if (opt.viewport && size !== "phone") continue; // a landscape phone: once is enough
    const [width, height] = opt.viewport ?? SIZES[size];
    const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: Number(process.env.SCALE) || (size === "desktop" ? 1 : 2), locale: "es-ES", hasTouch: size !== "desktop" });
    if (!opt.welcome) await ctx.addInitScript(welcomed);
    const p = await ctx.newPage();
    const errors = watch(p);
    try {
      await open(p);
      await ready(p);
      const overflow = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (overflow > 0) errors.push(`horizontal overflow ${overflow}px`);
      // Full-page captures: pinned parts would be painted mid-page, so put them back in the flow first.
      if (opt.full) await p.evaluate(() => { for (const e of document.querySelectorAll(".top, .review-card, .dock, .voice-book")) e.style.position = "static"; window.scrollTo(0, 0); });
      await p.screenshot({ path: `${OUT}/${name}-${size}.png`, fullPage: !!opt.full });
    } catch (e) {
      errors.push(`SCRIPT: ${String(e).split("\n")[0]}`);
      await p.screenshot({ path: `${OUT}/${name}-${size}-FAILED.png` }).catch(() => {});
    }
    report(name, size, errors);
    await ctx.close();
  }
}

// ---- the printed report, as PDF; then check that the print document is emptied afterwards
if (!filter || filter.split(",").some((f) => "40-impresion".includes(f))) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: "es-ES" });
  await ctx.addInitScript(welcomed);
  await ctx.addInitScript(() => (window.print = () => (window.__printed = true)));
  const p = await ctx.newPage();
  const errors = watch(p);
  try {
    await p.goto(`${BASE}?demo&rapido#/libro/${B1}`);
    await p.waitForSelector(".book-tools .link");
    await p.click(".book-tools .link");
    await p.waitForFunction(() => window.__printed === true);
    await p.emulateMedia({ media: "print" });
    await p.pdf({ path: `${OUT}/40-impresion.pdf`, format: "A4" });
    await p.evaluate(() => window.dispatchEvent(new Event("afterprint")));
    const left = await p.evaluate(() => document.getElementById("print-root").childElementCount);
    if (left) errors.push("print-root not emptied after printing");
  } catch (e) {
    errors.push(`SCRIPT: ${String(e).split("\n")[0]}`);
  }
  report("40-impresion", "pdf", errors);
  await ctx.close();
}

await browser.close();
console.log(problems ? `${problems} with problems` : "no console errors, no CSP violations, no horizontal overflow");
process.exit(problems ? 1 : 0);

// Prueba E2E de humo: sirve el sitio, recorre todas las rutas y falla ante errores de consola.
// Uso: npm run test:e2e  (requiere Playwright con Chromium disponible)
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = fileURLToPath(new URL("../../", import.meta.url));
const PORT = 8765;
const server = spawn("python3", ["-m", "http.server", String(PORT)], { cwd: root, stdio: "ignore" });
const ROUTES = ["#/", "#/dashboard", "#/directorio", "#/startup/aduanaflow", "#/startup/startupos-100", "#/paymex", "#/agentes", "#/comportamiento", "#/inversores", "#/auditoria", "#/exportar"];
const shots = process.env.SHOTS_DIR;

let failures = 0;
try {
  await sleep(800);
  const browser = await chromium.launch();
  for (const viewport of [{ width: 1366, height: 900 }, { width: 375, height: 800 }]) {
    const page = await browser.newPage({ viewport });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    for (const r of ROUTES) {
      await page.goto(`http://localhost:${PORT}/${r}`);
      await page.waitForSelector("main h1");
      await page.waitForTimeout(300);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      if (overflow) errors.push(`${r}: desbordamiento horizontal a ${viewport.width}px`);
      if (shots) await page.screenshot({ path: `${shots}/${viewport.width}-${r.replace(/[#/]+/g, "_") || "home"}.png`, fullPage: false });
    }
    // Clic en la tarjeta de una startup → consola Dualidad N4 con nodos y datos propios de esa empresa
    await page.goto(`http://localhost:${PORT}/#/directorio`);
    await page.click('[data-n4="aduanaflow"] p');
    await page.waitForSelector("#n4-dialog[open] dualidad-n4");
    const n4 = await page.$eval("#n4-dialog dualidad-n4", (el) => ({
      nodes: el.shadowRoot.querySelectorAll("[data-node]").length,
      root: el.shadowRoot.querySelector('[data-k="root"]').textContent,
      ops: el.shadowRoot.querySelector('[data-k="domain"]').textContent,
      orqs: [...el.shadowRoot.querySelectorAll(".lbl-orq")].map((t) => t.textContent),
      worker: Boolean(el.shadowRoot.querySelector('[data-node="EXPE-01"]')),
    }));
    if (n4.nodes !== 33 || n4.root !== "ADUANAFLOW" || !n4.ops.includes("Clasificación documental") || n4.orqs.join() !== "EXPE,CLAS,SEGU" || !n4.worker) errors.push(`consola N4: ${JSON.stringify(n4)}`);
    await page.waitForTimeout(2500);
    if (shots) await page.screenshot({ path: `${shots}/${viewport.width}-dualidad.png`, fullPage: false });
    // Pestaña Red → red orquestada estilo Obsidian + Claude
    await page.click("#n4-tab-red");
    await page.waitForSelector("#n4-dialog[open] .red-graph .red-node");
    await page.waitForSelector("#n4-dialog .red-log li:nth-child(3)");
    const red = await page.evaluate(() => ({
      nodes: document.querySelectorAll("#n4-dialog .red-node").length,
      edges: document.querySelectorAll("#n4-dialog .red-edge").length,
      note: document.querySelector("#n4-dialog .red-note h3")?.textContent,
      proceso: Boolean(document.querySelector('#n4-dialog [data-id="Proceso · Clasificación documental"]')),
    }));
    if (red.nodes < 20 || red.edges < red.nodes || red.note !== "ADUANAFLOW" || !red.proceso) errors.push(`red: ${JSON.stringify(red)}`);
    if (viewport.width > 1100) {
      await page.click('#n4-dialog .red-node[data-id="Claude · Orquestador"] .red-dot', { force: true });
      const opened = await page.textContent("#n4-dialog .red-note h3");
      if (opened !== "Claude · Orquestador") errors.push(`clic en nodo abrió: ${opened}`);
    }
    await page.fill("#red-q", "riesgo de calidad de datos");
    await page.press("#red-q", "Enter");
    const answer = await page.textContent("#n4-dialog .red-note h3");
    if (answer !== "Riesgo · Calidad de datos") errors.push(`pregunta a Claude abrió: ${answer}`);
    await page.click("#n4-dialog-close");
    if (await page.$("#n4-dialog[open]")) errors.push("el diálogo N4 no se cerró");
    // Flujo crítico: corrida de agente → aprobación → bitácora íntegra
    await page.goto(`http://localhost:${PORT}/#/agentes?s=aduanaflow`);
    await page.click("#run button[type=submit]");
    await page.waitForSelector("#run-out h2");
    await page.goto(`http://localhost:${PORT}/#/auditoria`);
    await page.fill("#reviewer input", "Tesoreria");
    await page.click("[data-decide=aprobada]");
    await page.click("#verify");
    const verify = await page.textContent("#verify-out");
    if (!verify.includes("íntegra")) errors.push(`verificación: ${verify}`);
    if (errors.length) { failures += errors.length; console.error(`[${viewport.width}px]`, errors); }
    await page.close();
  }
  await browser.close();
} finally {
  server.kill();
}
if (failures) process.exit(1);
console.log("E2E OK");

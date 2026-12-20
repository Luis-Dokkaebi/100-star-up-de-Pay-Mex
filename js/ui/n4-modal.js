// Consola Dualidad N4 por startup: al dar clic en la tarjeta (o en «Ver orquestación N4»)
// se abre un diálogo con las dos hojas de 33 agentes adaptadas a los procesos de esa empresa.
// El web component vive en n4/dualidad-n4.js (copia de Luis-Dokkaebi/Pay-Mex-deep-supplier).
// Pestaña por defecto: la consola Dualidad con un enjambre propio de cada startup (js/domain/enjambre.js).
// Segunda pestaña: la red orquestada estilo Obsidian + Claude (js/ui/red-view.js).
import { findStartup } from "../domain/portfolio.js";
import { enjambreDe } from "../domain/enjambre.js";
import { mountRed } from "./red-view.js";

const DIALOG_ID = "n4-dialog";

/** Atributos del componente para una startup: nombre, vertical, idea (procesos), exposición FX y número. */
export function n4Attributes(s) {
  return {
    empresa: s.name,
    vertical: s.vertical,
    idea: s.idea,
    fx: s.fxExposure ? "1" : "0",
    numero: String(s.n),
  };
}

function ensureDialog() {
  const existing = document.getElementById(DIALOG_ID);
  if (existing) return existing;
  const dialog = document.createElement("dialog");
  dialog.id = DIALOG_ID;
  dialog.className = "n4-dialog";
  dialog.setAttribute("aria-labelledby", "n4-dialog-title");
  dialog.innerHTML = `
    <header class="n4-dialog-head">
      <div>
        <p class="eyebrow" id="n4-dialog-eyebrow"></p>
        <h2 id="n4-dialog-title"></h2>
      </div>
      <div class="n4-tabs" role="tablist" aria-label="Vistas de la orquestación">
        <button type="button" role="tab" id="n4-tab-dualidad" aria-controls="n4-dialog-body" data-tab="dualidad">Dualidad N4 · 33 agentes</button>
        <button type="button" role="tab" id="n4-tab-red" aria-controls="n4-dialog-body" data-tab="red">Red · Obsidian + Claude</button>
      </div>
      <a class="btn" id="n4-dialog-ficha" href="#/">Ver ficha</a>
      <button class="btn btn-primary" type="button" id="n4-dialog-close">Cerrar</button>
    </header>
    <div class="n4-dialog-body" id="n4-dialog-body" role="tabpanel"></div>`;
  document.body.append(dialog);
  dialog.querySelector("#n4-dialog-close").addEventListener("click", () => dialog.close());
  dialog.querySelector("#n4-dialog-ficha").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });
  dialog.querySelector(".n4-tabs").addEventListener("click", (e) => {
    const tab = e.target instanceof Element ? e.target.closest("[data-tab]") : null;
    if (tab && dialog.startup) showTab(dialog, tab.dataset.tab);
  });
  dialog.addEventListener("close", () => {
    dialog.cleanup?.();
    dialog.cleanup = null;
    dialog.querySelector("#n4-dialog-body").replaceChildren();
    dialog.returnFocusTo?.focus?.({ preventScroll: true });
  });
  window.addEventListener("hashchange", () => { if (dialog.open) dialog.close(); });
  return dialog;
}

/** Muestra una pestaña: «red» (Obsidian + Claude) o «dualidad» (consola de 33 agentes). */
function showTab(dialog, tab) {
  const s = dialog.startup;
  const body = dialog.querySelector("#n4-dialog-body");
  dialog.cleanup?.();
  dialog.cleanup = null;
  for (const b of dialog.querySelectorAll("[data-tab]")) {
    const selected = b.dataset.tab === tab;
    b.setAttribute("aria-selected", String(selected));
    b.classList.toggle("active", selected);
  }
  body.setAttribute("aria-labelledby", `n4-tab-${tab}`);
  body.classList.toggle("is-red", tab === "red");
  if (tab === "red") {
    const host = document.createElement("div");
    host.className = "red-host";
    body.replaceChildren(host);
    dialog.cleanup = mountRed(host, s);
    return;
  }
  const el = document.createElement("dualidad-n4");
  for (const [k, v] of Object.entries(n4Attributes(s))) el.setAttribute(k, v);
  el.enjambre = enjambreDe(s);
  body.replaceChildren(el);
}

/** Abre la orquestación de la startup indicada (pestaña «dualidad» por defecto); devuelve false si no existe. */
export function openN4(slug, opener = null, tab = "dualidad") {
  const s = findStartup(slug);
  if (!s) return false;
  const dialog = ensureDialog();
  dialog.querySelector("#n4-dialog-eyebrow").textContent = `${s.id} · ${s.vertical} · Orquestación semántica recursiva autoevolutiva · Nivel 4`;
  dialog.querySelector("#n4-dialog-title").textContent = `${s.name} × Pay Mex · Dualidad N4`;
  dialog.querySelector("#n4-dialog-ficha").setAttribute("href", `#/startup/${s.slug}`);
  dialog.startup = s;
  showTab(dialog, tab);
  dialog.returnFocusTo = opener;
  if (!dialog.open) dialog.showModal();
  return true;
}

/** Delegación: cualquier clic en una tarjeta [data-n4] (salvo sus enlaces) abre la consola. */
export function bindN4Cards(container) {
  container.addEventListener("click", (e) => {
    const target = e.target instanceof Element ? e.target : null;
    if (!target || target.closest("a")) return;
    const card = target.closest("[data-n4]");
    if (!card) return;
    openN4(card.dataset.n4, target.closest("button") ?? card);
  });
}

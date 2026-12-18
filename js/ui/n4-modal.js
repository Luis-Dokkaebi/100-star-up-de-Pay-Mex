// Consola Dualidad N4 por startup: al dar clic en la tarjeta (o en «Ver orquestación N4»)
// se abre un diálogo con las dos hojas de 33 agentes adaptadas a los procesos de esa empresa.
// El web component vive en n4/dualidad-n4.js (copia de Luis-Dokkaebi/Pay-Mex-deep-supplier).
import { findStartup } from "../domain/portfolio.js";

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
      <a class="btn" id="n4-dialog-ficha" href="#/">Ver ficha</a>
      <button class="btn btn-primary" type="button" id="n4-dialog-close">Cerrar</button>
    </header>
    <div class="n4-dialog-body" id="n4-dialog-body"></div>`;
  document.body.append(dialog);
  dialog.querySelector("#n4-dialog-close").addEventListener("click", () => dialog.close());
  dialog.querySelector("#n4-dialog-ficha").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener("close", () => {
    dialog.querySelector("#n4-dialog-body").replaceChildren();
    dialog.returnFocusTo?.focus?.({ preventScroll: true });
  });
  window.addEventListener("hashchange", () => { if (dialog.open) dialog.close(); });
  return dialog;
}

/** Abre la consola N4 de la startup indicada; devuelve false si no existe. */
export function openN4(slug, opener = null) {
  const s = findStartup(slug);
  if (!s) return false;
  const dialog = ensureDialog();
  dialog.querySelector("#n4-dialog-eyebrow").textContent = `${s.id} · ${s.vertical} · Orquestación semántica recursiva autoevolutiva · Nivel 4`;
  dialog.querySelector("#n4-dialog-title").textContent = `${s.name} × Pay Mex · Dualidad N4`;
  dialog.querySelector("#n4-dialog-ficha").setAttribute("href", `#/startup/${s.slug}`);
  const el = document.createElement("dualidad-n4");
  for (const [k, v] of Object.entries(n4Attributes(s))) el.setAttribute(k, v);
  dialog.querySelector("#n4-dialog-body").replaceChildren(el);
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

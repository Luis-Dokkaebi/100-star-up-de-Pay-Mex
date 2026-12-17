// Utilidades de render seguras: todo valor interpolado se escapa salvo que se marque con raw().

const RAW = Symbol("raw");

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Marca un fragmento HTML ya construido de forma segura. */
export const raw = (html) => ({ [RAW]: true, html: String(html) });

function render(value) {
  if (value === null || value === undefined || value === false) return "";
  if (Array.isArray(value)) return value.map(render).join("");
  if (typeof value === "object" && value[RAW]) return value.html;
  return escapeHtml(value);
}

/** Plantilla etiquetada: html`<p>${texto}</p>` escapa texto; arreglos de html`` se concatenan. */
export function html(strings, ...values) {
  let out = strings[0];
  values.forEach((v, i) => {
    out += render(v) + strings[i + 1];
  });
  return raw(out);
}

export const usd = (n, digits = 0) =>
  Number.isFinite(n) ? `$${n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}` : "—";
export const mxn = (n) => (Number.isFinite(n) ? `$${n.toLocaleString("es-MX", { maximumFractionDigits: 0 })} MXN` : "—");
export const pct = (x, digits = 1) => (Number.isFinite(x) ? `${(x * 100).toFixed(digits)}%` : "—");
export const months = (x) => (Number.isFinite(x) ? `${x.toFixed(1)} meses` : "sin burn neto (sim.)");

export const SIM = raw('<span class="badge badge-sim" title="Dato de demostración: simulated = true">SIMULADO</span>');

export function mount(el, fragment) {
  el.innerHTML = fragment.html;
}

/** Lee un formulario como objeto plano. */
export function formValues(form) {
  return Object.fromEntries(new FormData(form).entries());
}

export function announce(message) {
  const live = document.getElementById("live");
  if (live) live.textContent = message;
}

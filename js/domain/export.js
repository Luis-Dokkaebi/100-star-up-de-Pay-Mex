// Exportación CSV/JSON. Protege contra inyección de fórmulas en hojas de cálculo.

const FORMULA_START = /^[=+\-@\t\r]/;

export function csvCell(value) {
  if (value === null || value === undefined) return "";
  let text = typeof value === "number" ? (Number.isFinite(value) ? String(value) : "") : String(value);
  if (FORMULA_START.test(text) && typeof value !== "number") text = `'${text}`;
  return /[",\n\r;]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** columns: [{ key, label, get?(row) }] */
export function toCSV(rows, columns) {
  const head = columns.map((c) => csvCell(c.label)).join(",");
  const body = rows.map((r) => columns.map((c) => csvCell(c.get ? c.get(r) : r[c.key])).join(","));
  return "\uFEFF" + [head, ...body].join("\r\n");
}

export function toJSON(data) {
  return JSON.stringify(data, (_k, v) => (v === Infinity ? "Infinity" : v), 2);
}

/** Descarga en navegador (solo UI). */
export function download(filename, text, mime) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

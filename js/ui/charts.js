// Gráficas SVG de una sola serie: barras finas, extremos redondeados, eje recesivo,
// tooltip por barra (hover/foco) y tabla equivalente provista por cada vista.
import { escapeHtml, raw } from "./dom.js";

/**
 * data: [{ label, value, tip }]. Una serie → un color, sin leyenda.
 * options: { height, valueFormat, ariaLabel, labelEvery }
 */
export function barChart(data, { height = 220, valueFormat = String, ariaLabel = "Gráfica", labelEvery = 1 } = {}) {
  const width = Math.max(320, data.length * 34);
  const pad = { t: 16, r: 8, b: 64, l: 36 };
  const max = Math.max(1, ...data.map((d) => d.value));
  const innerH = height - pad.t - pad.b;
  const slot = (width - pad.l - pad.r) / data.length;
  const bw = Math.max(6, Math.min(22, slot - 2));
  const ticks = [0, 0.5, 1].map((f) => Math.round(max * f));
  const grid = ticks
    .map((v) => {
      const y = pad.t + innerH - (v / max) * innerH;
      return `<line class="grid" x1="${pad.l}" x2="${width - pad.r}" y1="${y}" y2="${y}"/><text class="axis" x="${pad.l - 6}" y="${y + 4}" text-anchor="end">${escapeHtml(valueFormat(v))}</text>`;
    })
    .join("");
  const bars = data
    .map((d, i) => {
      const h = Math.max(d.value > 0 ? 2 : 0, (d.value / max) * innerH);
      const x = pad.l + i * slot + (slot - bw) / 2;
      const y = pad.t + innerH - h;
      const r = Math.min(4, bw / 2, h);
      const path = h > 0
        ? `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + bw - r} Q${x + bw},${y} ${x + bw},${y + r} V${y + h} Z`
        : "";
      const tip = d.tip ?? `${d.label}: ${valueFormat(d.value)}`;
      const label = i % labelEvery === 0
        ? `<text class="axis" transform="translate(${x + bw / 2},${pad.t + innerH + 10}) rotate(55)">${escapeHtml(truncate(d.label, 14))}</text>`
        : "";
      return `<g class="bar" tabindex="0" role="img" aria-label="${escapeHtml(tip)}" data-tip="${escapeHtml(tip)}">
        <rect class="hit" x="${pad.l + i * slot}" y="${pad.t}" width="${slot}" height="${innerH}"/>
        <path d="${path}"/>${label}</g>`;
    })
    .join("");
  return raw(`<div class="chart" data-chart>
    <svg viewBox="0 0 ${width} ${height}" width="100%" preserveAspectRatio="xMinYMin meet" role="group" aria-label="${escapeHtml(ariaLabel)}">
      ${grid}<line class="baseline" x1="${pad.l}" x2="${width - pad.r}" y1="${pad.t + innerH}" y2="${pad.t + innerH}"/>${bars}
    </svg><div class="tooltip" hidden></div></div>`);
}

/**
 * Barras horizontales con etiquetas directas (para categorías con nombres largos).
 * data: [{ label, value, display }]
 */
export function hbarList(data, { ariaLabel = "Gráfica" } = {}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const rows = data.map((d) => `<li class="hbar" tabindex="0" data-tip="${escapeHtml(`${d.label}: ${d.display}`)}">
      <span class="hbar-label">${escapeHtml(d.label)}</span>
      <span class="hbar-track"><span class="hbar-fill" style="width:${((d.value / max) * 100).toFixed(2)}%"></span></span>
      <span class="hbar-value">${escapeHtml(d.display)}</span></li>`).join("");
  return raw(`<ul class="hbars" role="list" aria-label="${escapeHtml(ariaLabel)}">${rows}</ul>`);
}

const truncate = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** Conecta los tooltips de todas las gráficas dentro de root. */
export function wireCharts(root) {
  root.querySelectorAll("[data-chart]").forEach((chart) => {
    const tip = chart.querySelector(".tooltip");
    const show = (g, evt) => {
      tip.textContent = g.dataset.tip;
      tip.hidden = false;
      const box = chart.getBoundingClientRect();
      const ref = evt && "clientX" in evt ? { x: evt.clientX, y: evt.clientY } : (() => { const b = g.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top }; })();
      tip.style.left = `${Math.min(box.width - 180, Math.max(0, ref.x - box.left + 12))}px`;
      tip.style.top = `${Math.max(0, ref.y - box.top - 36)}px`;
    };
    chart.querySelectorAll(".bar").forEach((g) => {
      g.addEventListener("pointermove", (e) => show(g, e));
      g.addEventListener("focus", () => show(g));
      g.addEventListener("pointerleave", () => { tip.hidden = true; });
      g.addEventListener("blur", () => { tip.hidden = true; });
    });
  });
}

// Grafo SVG de la red (estilo Obsidian): nodos por grupo, aristas de [[wikilinks]], arrastre, zoom, paneo,
// resaltado de vecinos al pasar el cursor y pulsos de orquestación que viajan por las aristas.
import { createSimulation } from "./red-force.js";
import { adjacency } from "../domain/red.js";

const SVG_NS = "http://www.w3.org/2000/svg";
export const GRAPH_SIZE = Object.freeze({ width: 1000, height: 720 });
const CLICK_TOLERANCE_PX = 4;
const ZOOM_MIN = 0.4;
const ZOOM_MAX = 3;
const ZOOM_STEP = 0.0015;
const PING_MS = 900;
const LABEL_MAX = 26;

const svgEl = (tag, attrs = {}) => {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
};
const shortLabel = (t) => (t.length > LABEL_MAX ? `${t.slice(0, LABEL_MAX - 1)}…` : t);
const edgeKey = (a, b) => [a, b].sort().join("\u0000");

/**
 * Monta el grafo dentro de un <svg>. Devuelve la API que usa la vista.
 * @param {SVGSVGElement} svg
 * @param {object} vault de buildVault()
 * @param {{ reducedMotion: boolean, onOpen: (id: string) => void }} opts
 */
export function createGraph(svg, vault, { reducedMotion, onOpen }) {
  const { width, height } = GRAPH_SIZE;
  const adj = adjacency(vault);
  const sim = createSimulation(vault.notes.map((n) => n.id), vault.edges, { width, height, seed: vault.slug });
  const view = { x: 0, y: 0, k: 1 };
  const root = svgEl("g", { class: "red-root" });
  const edgeLayer = svgEl("g", { class: "red-edges" });
  const pulseLayer = svgEl("g", { class: "red-pulses" });
  const nodeLayer = svgEl("g", { class: "red-nodes" });
  root.append(edgeLayer, pulseLayer, nodeLayer);
  svg.replaceChildren(root);

  const edgeEls = new Map();
  for (const [a, b] of vault.edges) {
    const line = svgEl("line", { class: "red-edge" });
    edgeEls.set(edgeKey(a, b), { line, a, b });
    edgeLayer.append(line);
  }
  const nodeEls = new Map();
  for (const n of vault.notes) {
    const degree = adj[n.id].length;
    const r = n.group === "hub" ? 16 : n.group === "claude" ? 13 : 4.5 + Math.sqrt(degree) * 2.4;
    const g = svgEl("g", { class: `red-node g-${n.group}`, "data-id": n.id });
    const halo = svgEl("circle", { class: "red-halo", r: r + 7 });
    const dot = svgEl("circle", { class: "red-dot", r });
    const label = svgEl("text", { class: "red-label", y: r + 13, "text-anchor": "middle" });
    label.textContent = shortLabel(n.title);
    const tip = svgEl("title");
    tip.textContent = n.title;
    g.append(halo, dot, label, tip);
    nodeEls.set(n.id, g);
    nodeLayer.append(g);
  }

  let pos = sim.positions();
  const pulses = [];
  let frame = 0;
  let destroyed = false;

  function paint() {
    root.setAttribute("transform", `translate(${view.x} ${view.y}) scale(${view.k})`);
    for (const { line, a, b } of edgeEls.values()) {
      line.setAttribute("x1", pos[a].x); line.setAttribute("y1", pos[a].y);
      line.setAttribute("x2", pos[b].x); line.setAttribute("y2", pos[b].y);
    }
    for (const [id, g] of nodeEls) g.setAttribute("transform", `translate(${pos[id].x} ${pos[id].y})`);
  }

  function paintPulses(now) {
    for (let i = pulses.length - 1; i >= 0; i -= 1) {
      const p = pulses[i];
      const t = Math.min(1, (now - p.start) / p.duration);
      const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
      p.el.setAttribute("cx", pos[p.from].x + (pos[p.to].x - pos[p.from].x) * e);
      p.el.setAttribute("cy", pos[p.from].y + (pos[p.to].y - pos[p.from].y) * e);
      if (t >= 1) {
        p.el.remove();
        pulses.splice(i, 1);
        ping(p.to);
      }
    }
  }

  function loop(now) {
    if (destroyed) return;
    if (sim.tick()) pos = sim.positions();
    paintPulses(now);
    paint();
    frame = requestAnimationFrame(loop);
  }

  function ping(id) {
    const g = nodeEls.get(id);
    if (!g) return;
    g.classList.add("ping");
    setTimeout(() => g.classList.remove("ping"), PING_MS);
  }

  function focusNeighbors(id) {
    svg.classList.toggle("focusing", Boolean(id));
    const near = new Set(id ? [id, ...adj[id]] : []);
    for (const [nid, g] of nodeEls) g.classList.toggle("near", near.has(nid));
    for (const { line, a, b } of edgeEls.values()) line.classList.toggle("near", Boolean(id) && (a === id || b === id));
  }

  /* ---------- puntero: arrastre de nodo, paneo y zoom ---------- */
  const toGraph = (evt) => {
    const ctm = svg.getScreenCTM();
    const pt = ctm ? new DOMPoint(evt.clientX, evt.clientY).matrixTransform(ctm.inverse()) : { x: 0, y: 0 };
    return { sx: pt.x, sy: pt.y, gx: (pt.x - view.x) / view.k, gy: (pt.y - view.y) / view.k };
  };
  let drag = null;

  function onPointerDown(evt) {
    const nodeG = evt.target.closest?.(".red-node");
    const p = toGraph(evt);
    drag = { id: nodeG?.dataset.id ?? null, startX: evt.clientX, startY: evt.clientY, moved: false, sx: p.sx, sy: p.sy, vx: view.x, vy: view.y };
    svg.setPointerCapture(evt.pointerId);
  }
  function onPointerMove(evt) {
    if (!drag) {
      focusNeighbors(evt.target.closest?.(".red-node")?.dataset.id ?? null);
      return;
    }
    if (Math.hypot(evt.clientX - drag.startX, evt.clientY - drag.startY) > CLICK_TOLERANCE_PX) drag.moved = true;
    if (!drag.moved) return;
    const p = toGraph(evt);
    if (drag.id) {
      sim.pin(drag.id, p.gx, p.gy);
      sim.reheat(0.3);
      pos = sim.positions();
    } else {
      view.x = drag.vx + (p.sx - drag.sx);
      view.y = drag.vy + (p.sy - drag.sy);
    }
    if (reducedMotion) paint();
  }
  function onPointerUp(evt) {
    if (!drag) return;
    if (drag.id && drag.moved) {
      const p = toGraph(evt);
      sim.pin(drag.id, p.gx, p.gy, false);
    }
    if (drag.id && !drag.moved) onOpen(drag.id);
    drag = null;
  }
  function onWheel(evt) {
    evt.preventDefault();
    const p = toGraph(evt);
    const k = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, view.k * (1 - evt.deltaY * ZOOM_STEP)));
    view.x = p.sx - p.gx * k;
    view.y = p.sy - p.gy * k;
    view.k = k;
    if (reducedMotion) paint();
  }
  const onLeave = () => { if (!drag) focusNeighbors(null); };

  svg.addEventListener("pointerdown", onPointerDown);
  svg.addEventListener("pointermove", onPointerMove);
  svg.addEventListener("pointerup", onPointerUp);
  svg.addEventListener("pointercancel", onPointerUp);
  svg.addEventListener("pointerleave", onLeave);
  svg.addEventListener("wheel", onWheel, { passive: false });

  if (reducedMotion) {
    sim.settle();
    pos = sim.positions();
    paint();
  } else {
    frame = requestAnimationFrame(loop);
  }

  return {
    /** Marca la nota abierta. */
    setActive(id) {
      for (const [nid, g] of nodeEls) g.classList.toggle("active", nid === id);
    },
    /** Atenúa las notas que no pasan el filtro (null = sin filtro). */
    filter(match) {
      for (const [nid, g] of nodeEls) g.classList.toggle("dim", Boolean(match) && !match(nid));
    },
    /** Resalta un conjunto de notas (resultado de una pregunta a Claude). */
    highlight(ids) {
      const set = new Set(ids);
      for (const [nid, g] of nodeEls) g.classList.toggle("hit", set.has(nid));
    },
    /** Pulso que viaja de una nota a otra y deja la arista marcada como recorrida. */
    walk(from, to, durationMs) {
      edgeEls.get(edgeKey(from, to))?.line.classList.add("walked");
      if (reducedMotion || !pos[from] || !pos[to]) { ping(to); return; }
      const el = svgEl("circle", { class: "red-pulse", r: 5, cx: pos[from].x, cy: pos[from].y });
      pulseLayer.append(el);
      pulses.push({ el, from, to, start: performance.now(), duration: durationMs });
    },
    clearWalked() {
      for (const { line } of edgeEls.values()) line.classList.remove("walked");
    },
    recenter() {
      Object.assign(view, { x: 0, y: 0, k: 1 });
      sim.reheat(0.4);
      if (reducedMotion) { sim.settle(); pos = sim.positions(); paint(); }
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(frame);
    },
  };
}

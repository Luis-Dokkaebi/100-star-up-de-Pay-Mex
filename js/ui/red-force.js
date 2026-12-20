// Simulación de fuerzas para el grafo de la red (estilo grafo de Obsidian), sin DOM ni dependencias.
// Repulsión entre todos los nodos, resortes en las aristas y gravedad hacia el centro. Determinista por semilla.
import { mulberry32, hashString } from "../domain/rng.js";

const REPULSION = 17000;
const SPRING = 0.035;
const SPRING_LENGTH = 140;
const GRAVITY = 0.01;
const DAMPING = 0.82;
const ALPHA_DECAY = 0.985;
const ALPHA_MIN = 0.004;
const MAX_SPEED = 24;
const MIN_DIST2 = 36;

/**
 * Crea la simulación. Las posiciones viven en un estado interno que solo cambia con tick(), pin() y reheat().
 * @param {string[]} ids
 * @param {string[][]} edges pares [a, b]
 * @param {{ width: number, height: number, seed?: string }} opts
 */
export function createSimulation(ids, edges, { width, height, seed = "red" }) {
  const rand = mulberry32(hashString(seed));
  const index = new Map(ids.map((id, i) => [id, i]));
  const links = edges.map(([a, b]) => [index.get(a), index.get(b)]).filter(([a, b]) => a !== undefined && b !== undefined);
  const cx = width / 2;
  const cy = height / 2;
  const nodes = ids.map((id, i) => {
    const angle = (i / ids.length) * Math.PI * 2;
    const radius = 80 + rand() * Math.min(width, height) * 0.3;
    return { id, x: cx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius, vx: 0, vy: 0, pinned: false };
  });
  let alpha = 1;

  function push(a, b, fx, fy) {
    a.vx += fx; a.vy += fy;
    b.vx -= fx; b.vy -= fy;
  }

  function tick() {
    if (alpha < ALPHA_MIN) return false;
    for (let i = 0; i < nodes.length; i += 1) {
      for (let j = i + 1; j < nodes.length; j += 1) {
        const dx = nodes[i].x - nodes[j].x || 0.01;
        const dy = nodes[i].y - nodes[j].y || 0.01;
        const d2 = Math.max(dx * dx + dy * dy, MIN_DIST2);
        const d = Math.sqrt(d2);
        const f = (REPULSION / d2) * alpha;
        push(nodes[i], nodes[j], (dx / d) * f, (dy / d) * f);
      }
    }
    for (const [i, j] of links) {
      const dx = nodes[j].x - nodes[i].x;
      const dy = nodes[j].y - nodes[i].y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      const f = (d - SPRING_LENGTH) * SPRING * alpha;
      push(nodes[i], nodes[j], (dx / d) * f, (dy / d) * f);
    }
    for (const n of nodes) {
      if (n.pinned) { n.vx = 0; n.vy = 0; continue; }
      n.vx = (n.vx + (cx - n.x) * GRAVITY * alpha) * DAMPING;
      n.vy = (n.vy + (cy - n.y) * GRAVITY * alpha) * DAMPING;
      const speed = Math.hypot(n.vx, n.vy);
      if (speed > MAX_SPEED) { n.vx *= MAX_SPEED / speed; n.vy *= MAX_SPEED / speed; }
      n.x += n.vx;
      n.y += n.vy;
    }
    alpha *= ALPHA_DECAY;
    return true;
  }

  return {
    tick,
    /** Avanza hasta asentarse (o hasta maxTicks). */
    settle(maxTicks = 600) {
      for (let i = 0; i < maxTicks && tick(); i += 1);
    },
    /** Fija un nodo en (x, y); con pinned = false lo suelta. */
    pin(id, x, y, pinned = true) {
      const n = nodes[index.get(id)];
      if (!n) return;
      n.x = x; n.y = y; n.pinned = pinned;
    },
    reheat(value = 0.5) { alpha = Math.max(alpha, value); },
    get alpha() { return alpha; },
    /** Copia de las posiciones actuales: { id: { x, y } }. */
    positions() {
      return Object.fromEntries(nodes.map((n) => [n.id, { x: n.x, y: n.y }]));
    },
  };
}

// Motor Pay Mex (demostración). Fórmulas citadas en el PDF técnico:
// paridad cubierta de tasas, Movimiento Browniano Geométrico, Monte Carlo, VaR 95/99 y Kelly fraccional.
// Nada aquí ejecuta operaciones: solo calcula escenarios con datos de prueba.
import { mulberry32, normalFrom } from "./rng.js";

export const DEMO_MARKET = Object.freeze({
  spotUsdMxn: 18.2, // MXN por USD (dato de prueba, no cotización real)
  spotCnyMxn: 2.52, // MXN por CNY (dato de prueba)
  rMxn: 0.1, // tasa anual MXN (supuesto)
  rUsd: 0.045, // tasa anual USD (supuesto)
  rCny: 0.02, // tasa anual CNY (supuesto)
  sigma: 0.12, // volatilidad anual (supuesto)
  mu: 0.0, // deriva anual (supuesto neutral)
  source_type: "demo-sintético",
});

export const LIMITS = Object.freeze({
  maxPaths: 10000,
  minDays: 1,
  maxDays: 365,
  maxInvoice: 50_000_000,
});

/** Paridad cubierta: F = S × [(1 + r_dom × t/360) / (1 + r_ext × t/360)]. */
export function forwardRate(spot, rDomestic, rForeign, days) {
  if (!(spot > 0)) throw new Error("El spot debe ser positivo");
  if (!(days > 0)) throw new Error("El plazo debe ser positivo");
  const t = days / 360;
  return spot * ((1 + rDomestic * t) / (1 + rForeign * t));
}

/**
 * Trayectorias terminales del MBG dS = μS dt + σS dW (solución exacta):
 * S_T = S_0 · exp((μ − σ²/2)T + σ√T·Z).
 */
export function simulateTerminal({ spot, mu, sigma, days, paths, seed = 42 }) {
  const n = Math.min(Math.max(1, Math.floor(paths)), LIMITS.maxPaths);
  const T = days / 365;
  const rand = mulberry32(seed);
  const drift = (mu - (sigma * sigma) / 2) * T;
  const vol = sigma * Math.sqrt(T);
  const out = new Float64Array(n);
  for (let i = 0; i < n; i += 1) out[i] = spot * Math.exp(drift + vol * normalFrom(rand));
  return out;
}

/** Cuantil empírico (interpolación lineal) de un arreglo ordenado ascendente. */
export function quantileSorted(sorted, q) {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

/** Kelly fraccional f* = c × [(p·b − q) / b]. Nunca es permiso para operar. */
export function kellyFraction(p, b, c = 0.25) {
  if (!(p >= 0 && p <= 1)) throw new Error("p debe estar entre 0 y 1");
  if (!(b > 0)) throw new Error("b debe ser positivo");
  const raw = c * ((p * b - (1 - p)) / b);
  return Math.max(0, raw);
}

/** Valida y normaliza las entradas del escenario. Devuelve { ok, errors, value }. */
export function validateScenario(input) {
  const errors = [];
  const num = (k) => Number(input[k]);
  const v = {
    currency: input.currency === "CNY" ? "CNY" : "USD",
    invoice: num("invoice"),
    spot: num("spot"),
    rMxn: num("rMxn"),
    rForeign: num("rForeign"),
    days: Math.round(num("days")),
    sigma: num("sigma"),
    mu: num("mu"),
    paths: Math.round(num("paths")),
    loading: num("loading"),
    reserveBalance: num("reserveBalance"),
    seed: Math.round(num("seed")) || 42,
  };
  if (!(v.invoice > 0 && v.invoice <= LIMITS.maxInvoice)) errors.push(`Monto de factura entre 1 y ${LIMITS.maxInvoice.toLocaleString("en-US")}.`);
  if (!(v.spot > 0 && v.spot < 1000)) errors.push("Spot debe ser positivo y menor a 1000.");
  if (!(v.rMxn > -0.05 && v.rMxn < 1)) errors.push("Tasa MXN entre −5% y 100%.");
  if (!(v.rForeign > -0.05 && v.rForeign < 1)) errors.push("Tasa extranjera entre −5% y 100%.");
  if (!(v.days >= LIMITS.minDays && v.days <= LIMITS.maxDays)) errors.push("Plazo entre 1 y 365 días (el PDF considera tránsitos de 30 a 90).");
  if (!(v.sigma > 0 && v.sigma < 2)) errors.push("Volatilidad anual entre 0 y 200%.");
  if (!(Math.abs(v.mu) < 1)) errors.push("Deriva anual entre −100% y 100%.");
  if (!(v.paths >= 100 && v.paths <= LIMITS.maxPaths)) errors.push(`Trayectorias entre 100 y ${LIMITS.maxPaths}.`);
  if (!(v.loading >= 0 && v.loading <= 1)) errors.push("Recargo de prima entre 0% y 100%.");
  if (!(v.reserveBalance >= 0)) errors.push("Saldo de reserva no puede ser negativo.");
  return { ok: errors.length === 0, errors, value: Object.freeze(v) };
}

/**
 * Escenario completo para una factura en USD o CNY pagadera en `days`:
 * - exposición en MXN al spot y al forward teórico;
 * - pérdida del fondo = factura × max(S_T − F, 0) (desviación sobre el forward presupuestado);
 * - prima ilustrativa = E[pérdida] × (1 + recargo);
 * - VaR 95/99 de la pérdida y reserva sugerida = VaR 99;
 * - conciliación: saldo de reserva vs. VaR 99 (el Agente 4 detiene nuevas emisiones si no cubre).
 */
export function runScenario(input) {
  const { ok, errors, value: v } = validateScenario(input);
  if (!ok) return { ok, errors };
  const forward = forwardRate(v.spot, v.rMxn, v.rForeign, v.days);
  const terminal = simulateTerminal({ spot: v.spot, mu: v.mu, sigma: v.sigma, days: v.days, paths: v.paths, seed: v.seed });
  const losses = Array.from(terminal, (s) => v.invoice * Math.max(s - forward, 0)).sort((a, b) => a - b);
  const meanLoss = losses.reduce((a, b) => a + b, 0) / losses.length;
  const sortedRates = Array.from(terminal).sort((a, b) => a - b);
  const var95 = quantileSorted(losses, 0.95);
  const var99 = quantileSorted(losses, 0.99);
  const premium = meanLoss * (1 + v.loading);
  const coverage = var99 > 0 ? v.reserveBalance / var99 : Infinity;
  return {
    ok: true,
    errors: [],
    inputs: v,
    exposureMxnSpot: v.invoice * v.spot,
    forward,
    forwardPoints: forward - v.spot,
    exposureMxnForward: v.invoice * forward,
    premium,
    premiumPct: premium / (v.invoice * v.spot),
    expectedLoss: meanLoss,
    var95,
    var99,
    reserveSuggested: var99,
    coverage,
    halted: coverage < 1,
    rateP05: quantileSorted(sortedRates, 0.05),
    rateP50: quantileSorted(sortedRates, 0.5),
    rateP95: quantileSorted(sortedRates, 0.95),
    histogram: histogram(sortedRates, 24),
    simulated: true,
    executionBlocked: true,
  };
}

/** Histograma de tasas terminales para la gráfica (bins de igual ancho). */
export function histogram(sorted, bins) {
  if (sorted.length === 0) return [];
  const min = sorted[0];
  const max = sorted[sorted.length - 1];
  const width = (max - min) / bins || 1;
  const counts = new Array(bins).fill(0);
  for (const x of sorted) counts[Math.min(bins - 1, Math.floor((x - min) / width))] += 1;
  return counts.map((count, i) => ({ from: min + i * width, to: min + (i + 1) * width, count }));
}

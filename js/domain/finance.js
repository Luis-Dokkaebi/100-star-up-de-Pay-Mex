// Métricas financieras simuladas. Reglas: ARR = MRR × 12; MRR = clientes × precio;
// financiamiento ≠ ingresos; valuación ≠ caja. Todo es demostración editable.
import { mulberry32, hashString, between, intBetween } from "./rng.js";

export const ASSUMPTIONS = Object.freeze({
  costPerPersonUsd: 4000, // costo mensual total por persona (supuesto demo)
  infraUsd: 500, // infraestructura y herramientas por mes (supuesto demo)
  founderCashUsd: [10000, 40000], // caja propia antes de ronda (rango supuesto)
  raiseDeployedShare: [0.35, 0.9], // fracción de la ronda hipotética que sigue en caja
  churnMonthly: [0.015, 0.065],
  grossMargin: [0.7, 0.86],
  growthMonthly: [0.03, 0.16],
  cacMonths: [3, 9], // CAC expresado en meses de precio (supuesto)
});

/** Cuentas equivalentes mínimas para alcanzar un ARR con un precio mensual. */
export function accountsFor(arrTarget, monthlyPrice) {
  if (!(monthlyPrice > 0)) throw new Error("El precio mensual debe ser mayor que cero");
  return Math.ceil(arrTarget / (monthlyPrice * 12));
}

/** MRR mínimo aproximado (redondeado hacia arriba) para un ARR objetivo. */
export function minMrrFor(arrTarget) {
  return Math.ceil(arrTarget / 12);
}

export const arrFromMrr = (mrr) => mrr * 12;

/** Clientes acumulados (simulados) al completar el hito de índice idx (0..19). */
export function clientsAtMilestone(idx, price) {
  const a1 = Math.max(3, accountsFor(1000, price));
  const a10 = Math.max(a1, accountsFor(10000, price));
  const a100 = Math.max(a10, accountsFor(100000, price));
  const span = a100 - a10;
  const table = [
    0, 0, 0, 0, 0, // IDEA..DISTRIBUCIÓN 3
    3, // DISTRIBUCIÓN 4: 3 clientes de pago
    a1, a1, a1, // $1K ARR, primera contratación, fundraising
    a10, a10, // $10K ARR, PMF
    a10 + Math.round(span * 0.25), a10 + Math.round(span * 0.45), a10 + Math.round(span * 0.65),
    a100, // $100K ARR
    Math.round(a100 * 1.05), Math.round(a100 * 1.1), Math.round(a100 * 1.15), Math.round(a100 * 1.2), Math.round(a100 * 1.3),
  ];
  if (idx < 0) return 0;
  return table[Math.min(idx, table.length - 1)];
}

/** Tamaño de equipo simulado según hitos completados antes de la etapa actual. */
export function teamSizeAt(currentIndex) {
  if (currentIndex > 18) return 6; // MÁS CONTRATACIONES completado
  if (currentIndex > 15) return 4; // EL EQUIPO CRECE completado
  if (currentIndex > 7) return 2; // PRIMERA CONTRATACIÓN completada
  return 1;
}

/** Etapa actual simulada: sesgada hacia etapas tempranas, como en un portafolio real. */
export function stageIndexFor(seed) {
  const rand = mulberry32(seed ^ 0x9e3779b9);
  return Math.min(19, Math.floor(20 * Math.pow(rand(), 1.5)));
}

/**
 * Instantánea de métricas simuladas, coherente por construcción:
 * MRR = clientes × precio, ARR = MRR × 12, runway = caja / burn neto.
 */
export function simulateSnapshot(startup, currentIndex) {
  const rand = mulberry32(hashString(`snap:${startup.name}`));
  const lo = clientsAtMilestone(currentIndex - 1, startup.price);
  const hi = clientsAtMilestone(currentIndex, startup.price);
  const clients = hi > lo ? intBetween(rand, lo, hi - 1) : lo;
  const mrr = clients * startup.price;
  const arr = arrFromMrr(mrr);
  const churn = clients > 0 ? between(rand, ...ASSUMPTIONS.churnMonthly) : 0;
  const grossMargin = between(rand, ...ASSUMPTIONS.grossMargin);
  const growth = clients > 0 ? between(rand, ...ASSUMPTIONS.growthMonthly) : 0;
  const team = teamSizeAt(currentIndex);
  const raised = currentIndex > 8; // FUNDRAISING completado (escenario simulado)
  const cash = raised
    ? Math.round(startup.raise * between(rand, ...ASSUMPTIONS.raiseDeployedShare))
    : Math.round(between(rand, ...ASSUMPTIONS.founderCashUsd));
  const grossBurn = team * ASSUMPTIONS.costPerPersonUsd + ASSUMPTIONS.infraUsd;
  const netBurn = Math.round(grossBurn - mrr * grossMargin);
  const runway = netBurn <= 0 ? Infinity : cash / netBurn;
  const cac = Math.round(startup.price * between(rand, ...ASSUMPTIONS.cacMonths));
  return Object.freeze({
    clients,
    realClients: 0,
    mrr,
    arr,
    churn,
    grossMargin,
    growth,
    team,
    cash,
    grossBurn,
    netBurn,
    runway,
    cac,
    raisedScenario: raised,
  });
}

export const SEVERITY = Object.freeze({ CRITICAL: "crítico", SERIOUS: "serio", WARNING: "advertencia" });

/** Alertas derivadas de la instantánea simulada. */
export function alertsFor(snapshot) {
  const out = [];
  if (snapshot.runway < 3) out.push({ severity: SEVERITY.CRITICAL, text: `Runway simulado de ${snapshot.runway.toFixed(1)} meses (< 3).` });
  else if (snapshot.runway < 6) out.push({ severity: SEVERITY.SERIOUS, text: `Runway simulado de ${snapshot.runway.toFixed(1)} meses (< 6).` });
  if (snapshot.churn > 0.05) out.push({ severity: SEVERITY.WARNING, text: `Churn mensual simulado de ${(snapshot.churn * 100).toFixed(1)}% (> 5%).` });
  if (snapshot.clients > 0 && snapshot.clients < 5) out.push({ severity: SEVERITY.WARNING, text: "Concentración: menos de 5 clientes simulados." });
  return out;
}

/** Recalcula ARR con supuestos editables (simulador de hitos). */
export function projectArr({ price, clients, growth, churn, months }) {
  const rows = [];
  let c = clients;
  for (let m = 1; m <= months; m += 1) {
    c = Math.max(0, c * (1 + growth - churn));
    const mrr = Math.round(c) * price;
    rows.push({ month: m, clients: Math.round(c), mrr, arr: mrr * 12 });
  }
  return rows;
}

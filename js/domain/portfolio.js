// Ensambla las 100 fichas: datos del prompt maestro + derivados simulados coherentes.
import { STARTUPS_RAW } from "../data/startups.js";
import { hashString } from "./rng.js";
import { SIM_CUTOFF, addMonths, simulated } from "./meta.js";
import { MILESTONES, buildJourney } from "./journey.js";
import { simulateSnapshot, alertsFor, accountsFor, stageIndexFor, ASSUMPTIONS } from "./finance.js";
import { ownAgents, initialMemory } from "./agents.js";
import { experimentsFor } from "./experiments.js";

/** Verticales con exposición cambiaria habitual: módulo Pay Mex activo por defecto. */
export const FX_VERTICALS = Object.freeze(new Set([
  "comercio exterior", "cross-border commerce", "supply chain", "procurement", "tesorería",
  "fintech B2B", "logística", "industria", "última milla", "wealth technology",
]));

export const slugify = (name) => name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

export function priceBand(price) {
  if (price < 150) return "Entrada (< $150/mes)";
  if (price < 300) return "Media ($150–$299/mes)";
  return "Alta (≥ $300/mes)";
}

const USE_OF_FUNDS = Object.freeze([
  ["Producto e ingeniería", 0.4],
  ["Distribución y ventas", 0.3],
  ["Seguridad, cumplimiento y legal", 0.15],
  ["Operación y reserva", 0.15],
]);

function profile(s, fx) {
  const usd = (n) => `$${n.toLocaleString("en-US")} USD`;
  return {
    problem: `Pymes y equipos de ${s.vertical} resuelven hoy de forma manual lo que ${s.name} propone: ${s.idea}. Dolor por validar con 20 entrevistas.`,
    solution: `${s.name} ${s.idea}, con agentes supervisados que dejan trazabilidad y piden aprobación humana en decisiones de alto impacto.`,
    icp: `Pymes y equipos especializados del sector ${s.vertical}; validar el perfil exacto mediante entrevistas antes de escalar.`,
    valueProposition: `Menos trabajo repetitivo y menos errores en ${s.vertical}, con resultados medibles y auditables.`,
    product: `Flujo principal acotado: ${s.idea}. Panel, historial y exportaciones.`,
    pricing: `${usd(s.price)} por cuenta al mes (plan inicial de software). Ingreso anual por cuenta: ${usd(s.price * 12)}. Ajustar moneda, impuestos y disposición a pagar en cada mercado.`,
    revenueModel: "Suscripción mensual por cuenta",
    channels: ["Contacto directo con prospectos cualificados", "Guías prácticas y referidos", "Alianzas sectoriales", "Partners con atribución", "Benchmark con datos autorizados"],
    competition: `Por investigar: hojas de cálculo y procesos manuales, software horizontal y soluciones especializadas de ${s.vertical}. No se nombran competidores sin verificar.`,
    risks: ["Disposición a pagar", "Calidad de datos", "Integración con sistemas existentes", "Ciberseguridad", "Privacidad", "Concentración de clientes", "Costos de soporte", "Regulación sectorial"],
    paymex: fx
      ? "Activo por defecto: exposición MXN/USD/CNY, costo aterrizado, escenarios de tipo de cambio, vencimientos, alertas y propuestas de cobertura supervisadas."
      : "Desactivado por defecto: sin exposición cambiaria típica. Se activa solo para clientes que lo necesiten.",
  };
}

function pitch(s, snap, fx) {
  return {
    problem: `Equipos de ${s.vertical} pierden tiempo y cometen errores en tareas que ${s.name} automatiza.`,
    initialUser: `Pymes y equipos especializados de ${s.vertical}.`,
    solution: `${s.name}: ${s.idea}.`,
    whyNow: "Los agentes supervisados ya permiten automatizar tareas repetitivas con auditoría y costo bajo; la adopción digital pyme crece.",
    demo: "Prototipo con datos sintéticos navegable en esta plataforma.",
    traction: `SIMULADO: ${snap.clients} clientes, MRR $${snap.mrr.toLocaleString("en-US")} USD. Clientes reales: 0.`,
    businessModel: `Suscripción de $${s.price} USD por cuenta al mes; $100K ARR requiere ${accountsFor(100000, s.price)} cuentas.`,
    market: "Mercado por validar con datos bottom-up (cuentas potenciales × precio). Sin cifras de TAM inventadas.",
    competition: "Por investigar.",
    edge: `Orquestador + memoria semántica recursiva versionada + evaluación + sandbox + aprobaciones${fx ? " + motor Pay Mex de exposición FX" : ""}.`,
    learning: "Hipótesis de dolor y disposición a pagar pendientes de entrevistas reales.",
    hiring: "Producto/implementación o ventas según el cuello de botella.",
    risks: "Disposición a pagar, calidad de datos, integración, seguridad, regulación.",
    useOfFunds: USE_OF_FUNDS.map(([label, share]) => ({ label, share, amount: Math.round(s.raise * share) })),
    script: `${s.name} ayuda a pymes de ${s.vertical} a resolver tareas manuales y propensas a error mediante un producto que ${s.idea}. Empezamos por un flujo acotado, cobramos por suscripción y medimos activación, retención y ahorro operativo. La capa de agentes reduce trabajo repetitivo con permisos y auditoría${fx ? "; Pay Mex aporta análisis de exposición FX cuando existe comercio internacional" : ""}. Las cifras mostradas son escenarios de validación simulados, no tracción real.`,
  };
}

function build(raw) {
  const slug = slugify(raw.name);
  const s = { ...raw, slug, id: String(raw.n).padStart(3, "0") };
  const fx = FX_VERTICALS.has(s.vertical);
  const seed = hashString(s.name);
  const stageIndex = stageIndexFor(seed);
  const currentMonth = MILESTONES[stageIndex].month[0];
  const startDate = `${addMonths(SIM_CUTOFF, -(currentMonth - 1))}-01`;
  const snap = simulateSnapshot(s, stageIndex);
  return Object.freeze({
    ...s,
    priceBand: priceBand(s.price),
    fxExposure: fx,
    stageIndex,
    stage: MILESTONES[stageIndex].label,
    startDate,
    profile: Object.freeze(profile(s, fx)),
    snapshot: simulated(snap, [
      "MRR = clientes simulados × precio; ARR = MRR × 12 (no es caja cobrada).",
      `Costo por persona $${ASSUMPTIONS.costPerPersonUsd}/mes; infraestructura $${ASSUMPTIONS.infraUsd}/mes.`,
      "Caja tras ronda = fracción supuesta del objetivo hipotético; no hay inversión comprometida.",
      "Churn, margen, crecimiento y CAC: rangos de demostración.",
    ]),
    alerts: Object.freeze(alertsFor(snap)),
    journey: Object.freeze(buildJourney(s, startDate, stageIndex)),
    agents: ownAgents(s),
    memory: initialMemory(s),
    experiments: Object.freeze(experimentsFor(s)),
    pitch: Object.freeze(pitch(s, snap, fx)),
    approvalPolicy: "Toda acción de alto impacto requiere aprobación humana explícita; las propuestas de memoria se aprueban o rechazan en Agent Lab.",
    simulated: true,
  });
}

let cache = null;
export function getPortfolio() {
  if (!cache) cache = Object.freeze(STARTUPS_RAW.map(build));
  return cache;
}

export function findStartup(slugOrId) {
  return getPortfolio().find((s) => s.slug === slugOrId || s.id === slugOrId) ?? null;
}

export function verticals() {
  return [...new Set(getPortfolio().map((s) => s.vertical))].sort((a, b) => a.localeCompare(b, "es"));
}

/** Agregados del dashboard. */
export function portfolioTotals(list = getPortfolio()) {
  const sum = (f) => list.reduce((a, s) => a + f(s), 0);
  const finiteRunways = list.map((s) => s.snapshot.runway).filter(Number.isFinite);
  return {
    count: list.length,
    clients: sum((s) => s.snapshot.clients),
    mrr: sum((s) => s.snapshot.mrr),
    arr: sum((s) => s.snapshot.arr),
    alerts: sum((s) => s.alerts.length),
    medianRunway: median(finiteRunways),
    byStage: MILESTONES.map((m, i) => ({ label: m.label, count: list.filter((s) => s.stageIndex === i).length })),
    fxActive: list.filter((s) => s.fxExposure).length,
  };
}

function median(xs) {
  if (!xs.length) return null;
  const a = [...xs].sort((x, y) => x - y);
  const mid = Math.floor(a.length / 2);
  return a.length % 2 ? a[mid] : (a[mid - 1] + a[mid]) / 2;
}

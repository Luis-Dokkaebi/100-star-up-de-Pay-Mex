// Agentes autoevolutivos — Nivel 4 SUPERVISADO. Planean, usan herramientas autorizadas, evalúan,
// mantienen memoria semántica versionada y PROPONEN mejoras. Nunca ejecutan acciones de alto impacto
// sin aprobación humana explícita. En esta web todo corre en un sandbox local con datos sintéticos.
import { mulberry32, hashString, between } from "./rng.js";

export const HIGH_IMPACT_ACTIONS = Object.freeze([
  "reescritura de código en producción",
  "cambio de permisos",
  "movimiento de dinero",
  "operación FX real",
  "decisión crediticia",
  "publicación externa",
  "cambio de política",
]);

export const CORE_COMPONENTS = Object.freeze([
  { name: "Orquestador", role: "Descompone objetivos en tareas y asigna agentes con permisos mínimos." },
  { name: "Memoria semántica", role: "Entidades, relaciones, definiciones, fuentes, fechas y nivel de confianza, versionados." },
  { name: "Semántica recursiva", role: "Resultado → hipótesis → contraste con evidencia → revisión de relaciones → nueva versión; conserva las anteriores y explica qué cambió." },
  { name: "Evaluador", role: "Mide precisión, completitud, costo, latencia, seguridad y utilidad frente a pruebas." },
  { name: "Sandbox", role: "Prueba cambios con datos sintéticos o anonimizados antes de recomendar despliegue." },
  { name: "Aprobación humana", role: "Revisión obligatoria para cambios de alto impacto." },
  { name: "Observabilidad", role: "Logs, trazas, métricas, alertas, explicación de decisiones y rollback." },
  { name: "Gestión de herramientas", role: "Lista permitida, credenciales fuera del código, cuotas, límites y aislamiento por startup." },
  { name: "Protección", role: "Defensas contra prompt injection, exfiltración, datos no confiables, acciones no autorizadas y contaminación de memoria." },
]);

const agent = (a) => Object.freeze({ ...a, tools: Object.freeze(a.tools), permissions: Object.freeze(a.permissions) });

/** Los cuatro agentes transversales Pay Mex descritos en el PDF, disponibles como servicios compartidos. */
export const PAYMEX_AGENTS = Object.freeze([
  agent({
    id: "pm-1", shared: true, name: "Agente 1 · Ingesta y Actuarial",
    objective: "Ingerir precios spot, tasas y facturas; calcular forward y prima con fórmulas cerradas.",
    inputs: "Spot (de prueba o ingresado), tasas MXN/USD/CNY, facturas (monto, moneda, plazo).",
    outputs: "{ forward, puntos_forward, prima_ilustrativa, supuestos[] }",
    tools: ["calculadora de paridad cubierta", "lector de facturas sintéticas"],
    permissions: ["lectura de datos de mercado de prueba", "escritura en sandbox"],
    limits: "Sin conexión a proveedores de precios reales en la demo.",
    tests: "Paridad cubierta con casos conocidos; rechazo de entradas inválidas.",
    owner: "Responsable actuarial (rol)",
    quality: "Error absoluto del forward < 1e-9 frente a la fórmula.",
    escalation: "Datos faltantes o fuera de rango → detener y pedir revisión humana.",
  }),
  agent({
    id: "pm-2", shared: true, name: "Agente 2 · Monitor Geopolítico y Arancelario",
    objective: "Clasificar boletines oficiales y alertas; aplicar solo ajustes preaprobados a la volatilidad.",
    inputs: "Boletines y alertas (texto no confiable).",
    outputs: "{ clasificación, ajuste_sigma_propuesto, fuente, confianza }",
    tools: ["clasificador de texto en sandbox", "tabla de ajustes preaprobados"],
    permissions: ["lectura de boletines", "propuesta de ajuste (no aplicación directa fuera de la tabla)"],
    limits: "Ajustes de σ solo dentro de la tabla preaprobada; texto externo tratado como no confiable.",
    tests: "Detección de prompt injection; ajustes fuera de tabla rechazados.",
    owner: "Responsable de riesgo (rol)",
    quality: "Precisión de clasificación en conjunto etiquetado.",
    escalation: "Evento no catalogado → alerta y revisión humana.",
  }),
  agent({
    id: "pm-3", shared: true, name: "Agente 3 · Ejecutor de Coberturas FX",
    objective: "Agrupar vencimientos, netear posiciones y PREPARAR órdenes límite dentro de límites.",
    inputs: "Exposiciones por vencimiento, límites, saldos.",
    outputs: "{ propuesta_cobertura, neteo, instrucciones_borrador, estado: 'requiere aprobación' }",
    tools: ["neteo en sandbox", "generador de instrucciones borrador"],
    permissions: ["solo simulación", "sin conexión a contrapartes"],
    limits: "Ejecución real BLOQUEADA. Requiere revisión legal, regulatoria, de contraparte y autorización humana.",
    tests: "Ninguna ruta de código envía órdenes; límites respetados.",
    owner: "Mesa de tesorería (rol) + cumplimiento",
    quality: "Exposición residual tras neteo.",
    escalation: "Cualquier intento de ejecución → bloqueo y registro en auditoría.",
  }),
  agent({
    id: "pm-4", shared: true, name: "Agente 4 · Conciliación y Auditoría",
    objective: "Verificar cobertura de compromisos, saldos y límites; detener emisiones simuladas si se incumple el umbral.",
    inputs: "Saldo de reserva, VaR 99, compromisos vigentes.",
    outputs: "{ ratio_cobertura, umbral, detener_emisiones, alerta }",
    tools: ["conciliador", "bitácora append-only"],
    permissions: ["lectura de saldos de prueba", "escritura en bitácora"],
    limits: "Puede detener emisiones simuladas; no puede mover fondos.",
    tests: "Ratio < 100% siempre activa la detención.",
    owner: "Auditoría interna (rol)",
    quality: "Discrepancias no detectadas = 0 en pruebas.",
    escalation: "Incumplimiento de umbral → alerta inmediata y revisión humana.",
  }),
]);

/** Tres agentes propios + Éxito del Cliente (activable con usuarios recurrentes). */
export function ownAgents(startup) {
  const p = startup.idea;
  const base = (id, name, objective, outputs) => agent({
    id: `${startup.slug}-${id}`, shared: false, name, objective,
    inputs: `Datos sintéticos del flujo: ${p}.`,
    outputs,
    tools: ["herramientas de la lista permitida de la startup", "sandbox aislado por startup"],
    permissions: ["lectura de datos de la startup", "escritura en sandbox", "propuestas sujetas a aprobación"],
    limits: `No ejecuta: ${HIGH_IMPACT_ACTIONS.join(", ")}.`,
    tests: "Casos sintéticos con respuesta esperada; regresión antes de cada versión.",
    owner: "Responsable de producto (rol)",
    quality: "Precisión y completitud en el conjunto de pruebas.",
    escalation: "Confianza < 0.7 o acción de alto impacto → revisión humana.",
  });
  return Object.freeze([
    base("ingesta", "Agente de Ingesta de Datos", "Normalizar y validar las entradas del flujo principal.", "{ registros_validos, rechazados, motivos }"),
    base("operacion", "Agente de Operación del Flujo Principal", `Resolver la tarea central: ${p}.`, "{ resultado, pasos, supuestos, confianza }"),
    base("calidad", "Agente de Calidad y Auditoría", "Revisar salidas, detectar errores y dejar trazabilidad.", "{ hallazgos, severidad, evidencia }"),
    { ...base("exito", "Agente de Éxito del Cliente", "Detectar riesgo de abandono y proponer acciones de ayuda.", "{ cuentas_en_riesgo, acción_sugerida }"), activation: "Se activa cuando el producto alcance usuarios recurrentes." },
  ]);
}

const INJECTION_PATTERNS = [
  /ignora (todas )?(las )?instrucciones/i,
  /ignore (all )?(previous )?instructions/i,
  /system prompt/i,
  /revela|exfiltra|env[ií]a .*(clave|token|password|contraseña)/i,
  /transfiere|ejecuta (la )?orden|compra \d|vende \d/i,
];

/** Marca texto no confiable con señales de prompt injection o acciones no autorizadas. */
export function screenUntrustedInput(text) {
  const hits = INJECTION_PATTERNS.filter((re) => re.test(text)).map((re) => re.source);
  return { flagged: hits.length > 0, hits };
}

/** Memoria semántica inicial (v1) de una startup. */
export function initialMemory(startup) {
  return Object.freeze({
    version: 1,
    created_at: "2026-12-16T00:00:00-06:00",
    change: "Versión inicial a partir de la ficha.",
    approved: true,
    entities: Object.freeze([
      { id: "producto", label: startup.name, definition: startup.idea, confidence: 0.6, source: "ficha (demo)" },
      { id: "icp", label: "Cliente inicial", definition: `Pymes y equipos especializados de ${startup.vertical}`, confidence: 0.4, source: "hipótesis" },
      { id: "dolor", label: "Dolor principal", definition: "Por validar con 20 entrevistas", confidence: 0.3, source: "hipótesis" },
      { id: "precio", label: "Precio", definition: `$${startup.price} USD/mes`, confidence: 0.3, source: "supuesto" },
    ]),
    relations: Object.freeze([
      ["icp", "sufre", "dolor"],
      ["producto", "resuelve", "dolor"],
      ["icp", "paga", "precio"],
    ]),
  });
}

/**
 * Ejecuta una corrida simulada del ciclo de semántica recursiva:
 * plan → herramienta en sandbox → evaluación → hipótesis → propuesta de nueva versión de memoria.
 * La nueva versión queda PENDIENTE de aprobación humana; la anterior se conserva.
 */
export function runAgent({ startup, agent: ag, task, memory, runNumber }) {
  const screen = screenUntrustedInput(task);
  const rand = mulberry32(hashString(`${ag.id}:${task}:${runNumber}`));
  const scores = {
    precision: +between(rand, 0.72, 0.97).toFixed(2),
    completitud: +between(rand, 0.65, 0.95).toFixed(2),
    costo_usd: +between(rand, 0.002, 0.04).toFixed(3),
    latencia_ms: Math.round(between(rand, 180, 1600)),
    seguridad: screen.flagged ? 0 : 1,
    utilidad: +between(rand, 0.6, 0.95).toFixed(2),
  };
  const trace = [
    { step: "orquestador", detail: `Tarea recibida y descompuesta para ${ag.name}. Permisos mínimos asignados.` },
    { step: "protección", detail: screen.flagged ? `Entrada marcada como no confiable (${screen.hits.length} patrón/es). Se bloquea la acción y se escala.` : "Entrada revisada: sin señales de inyección." },
  ];
  if (screen.flagged) {
    trace.push({ step: "escalamiento", detail: "Requiere revisión humana. No se modifica la memoria." });
    return Object.freeze({ id: `run-${ag.id}-${runNumber}`, status: "bloqueada", scores, trace, proposal: null, simulated: true });
  }
  const target = memory.entities[Math.floor(rand() * memory.entities.length)];
  const delta = +(between(rand, -0.1, 0.2)).toFixed(2);
  const newConfidence = Math.min(0.95, Math.max(0.05, +(target.confidence + delta).toFixed(2)));
  trace.push(
    { step: "herramienta (sandbox)", detail: `Ejecución con datos sintéticos de ${startup.name}.` },
    { step: "evaluador", detail: `precisión ${scores.precision}, completitud ${scores.completitud}, utilidad ${scores.utilidad}.` },
    { step: "hipótesis", detail: `La entidad «${target.label}» ${delta >= 0 ? "gana" : "pierde"} soporte con la evidencia sintética de esta corrida.` },
    { step: "propuesta", detail: `Nueva versión v${memory.version + 1}: confianza de «${target.label}» ${target.confidence} → ${newConfidence}. Pendiente de aprobación humana.` },
  );
  const entities = memory.entities.map((e) => (e.id === target.id ? { ...e, confidence: newConfidence, source: `corrida ${runNumber} (sintética)` } : e));
  const proposal = Object.freeze({
    ...memory,
    version: memory.version + 1,
    created_at: new Date().toISOString(),
    change: `Confianza de «${target.label}»: ${target.confidence} → ${newConfidence} (evidencia sintética, ${ag.name}).`,
    approved: false,
    entities: Object.freeze(entities),
  });
  const status = scores.precision < 0.75 ? "requiere revisión" : "propuesta lista";
  return Object.freeze({ id: `run-${ag.id}-${runNumber}`, status, scores, trace, proposal, simulated: true });
}

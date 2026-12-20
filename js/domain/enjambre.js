// Enjambre Dualidad N4 a la medida de cada startup (las 100).
// Misma forma que la consola Pay Mex Dualidad: por hoja, 1 raíz nivel 4 + 3 orquestadores + 29 trabajadores
// (10 / 9 / 10). Hoja 1 es la startup: sus 3 orquestadores son los 3 procesos de su idea y cada trabajador usa
// sus agentes, riesgos, precio, métricas y etapa. Hoja 2 es Pay Mex revisando a esa startup (KYB, PLD, crédito).
// Se entrega al web component como propiedad `enjambre` (ver n4/dualidad-n4.js). Datos sintéticos y deterministas.
import { mulberry32, hashString, intBetween, between } from "./rng.js";
import { accountsFor } from "./finance.js";
import { processesFromIdea } from "./red.js";

const STOP = new Set(["de", "del", "la", "las", "los", "el", "y", "e", "a", "en", "para", "con", "por", "su", "sus"]);
const fold = (t) => String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const usd = (n) => `$${Math.round(n).toLocaleString("en-US")} USD`;
const pct = (x, d = 1) => `${(x * 100).toFixed(d)}%`;
// Minúscula inicial salvo en siglas (CFDI, KYC): «CFDI» se queda igual.
const low = (t) => (/^[A-ZÁÉÍÓÚÑ0-9]{2}/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1));
const capFirst = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const w = (name, phase, tag, output, permission = "Lectura") => [name, phase, tag, output, permission];

/**
 * Código corto y único de cada proceso para las etiquetas del anillo (como FX, DATA, LIQ en la consola original).
 * @param {string[]} processes
 * @returns {string[]}
 */
export function processCodes(processes) {
  const used = new Set();
  return processes.map((p, i) => {
    const words = fold(p).toUpperCase().split(/[^A-Z0-9]+/).filter((x) => x && !STOP.has(x.toLowerCase()));
    const base = (words[0] ?? `P${i + 1}`).slice(0, 4).padEnd(2, "X");
    let code = base;
    for (let n = 2; used.has(code); n += 1) code = `${base.slice(0, 3)}${n}`;
    used.add(code);
    return code;
  });
}

function operationWorkers(s, p, r) {
  const dolor = s.memory.entities.find((e) => e.id === "dolor");
  const regs = intBetween(r, 60, 2400);
  const rech = intBetween(r, 2, Math.max(3, Math.round(regs * 0.04)));
  return [
    w(`Ingesta · ${p}`, "03", "HECHO", `${regs.toLocaleString("en-US")} registros de ${low(p)} recibidos de clientes demo de ${s.vertical}`),
    w(`Normalización · ${p}`, "03", "SIMULACIÓN", `${pct(between(r, 0.93, 0.995))} de campos de ${low(p)} llevados al esquema de ${s.name}`, "Cálculo"),
    w(`Reglas de ${s.vertical}`, "03", "SIMULACIÓN", `${pct(between(r, 0.9, 0.99))} de ${low(p)} cumple las reglas de ${s.vertical}`, "Cálculo"),
    w(`Excepciones · ${p}`, "03", "RIESGO", `${intBetween(r, 2, 9)} excepciones en ${low(p)}: requieren revisión humana`),
    w(`Agente de ingesta · ${p}`, "03", "SIMULACIÓN", `${regs - rech} registros válidos, ${rech} rechazados con motivo (sandbox)`, "Escritura en borrador"),
    w(`Agente de operación · ${p}`, "03", "SIMULACIÓN", `Resuelve ${low(p)} en sandbox con confianza ${between(r, 0.72, 0.93).toFixed(2)}`, "Escritura en borrador"),
    w(`Ahorro · ${p}`, "03", "HIPÓTESIS", `Automatizar ${low(p)} ahorraría ${between(r, 4, 20).toFixed(1)} h por semana por cuenta (supuesto)`, "Cálculo"),
    w(`Riesgo · ${s.profile.risks[0]} (${p})`, "03", "RIESGO", `${s.profile.risks[0]} sin validar: precio de ${usd(s.price)}/mes por probar con clientes`),
    w(`Memoria · dolor de ${s.vertical}`, "03", "HIPÓTESIS", `«${dolor.definition}»: confianza ${dolor.confidence}, faltan entrevistas reales`),
    w(`Priorizador ${s.name}`, "07", "HECHO", `Excepciones de ${low(p)} quedan en PROPUESTO: requieren aprobación humana`, "Escritura en borrador"),
  ];
}

function controlWorkers(s, p, r, monto) {
  const payWorkers = s.fxExposure
    ? [
      w("Exposición MXN/USD", "04", "RIESGO", `Cobros en MXN contra pagos en USD: exposición de ${usd(monto)} por mes (simulado)`),
      w("Ruta Pay Mex · stablecoin", "04", "SIMULACIÓN", `Costo de ruta SPEI a USDC ${between(r, 0.45, 0.75).toFixed(2)}% vs banco ${between(r, 1.5, 2.3).toFixed(1)}% (simulado)`, "Cálculo"),
    ]
    : [
      w("Cobro de suscripción", "04", "SIMULACIÓN", `${usd(s.price)}/mes por cuenta vía SPEI (simulado)`, "Cálculo"),
      w("Pay Mex · FX opcional", "04", "HECHO", `Sin exposición cambiaria típica en ${s.vertical}: módulo FX apagado`),
    ];
  return [
    w(`Ingesta · ${p}`, "04", "HECHO", `${intBetween(r, 40, 1800).toLocaleString("en-US")} movimientos de ${low(p)} en la corrida demo`),
    w(`Conciliación · ${p}`, "04", "SIMULACIÓN", `Diferencia de conciliación en ${low(p)}: $0.00 USD`, "Cálculo"),
    w(`Huecos · ${p}`, "04", "RIESGO", `${intBetween(r, 1, 4)} huecos en la serie de ${low(p)} (semanas ${intBetween(r, 3, 20)} y siguiente)`),
    ...payWorkers,
    w(`Auditoría · ${p}`, "04", "HECHO", `Bitácora append-only de ${low(p)} con evidencia por registro`, "Escritura en borrador"),
    w(`Riesgo · ${s.profile.risks[1]} (${p})`, "04", "RIESGO", `${s.profile.risks[1]}: ${intBetween(r, 2, 7)}% de registros de ${low(p)} con campos incompletos`),
    w(`Cliente · pyme de ${s.vertical}`, "04", "HIPÓTESIS", `Pymes y equipos de ${s.vertical}: validar con 20 entrevistas`),
    w(`Límite · ${p}`, "04", "HECHO", `Límite base ±${usd(monto)} aplicado a ${low(p)}`),
  ];
}

function closeWorkers(s, p, r) {
  const snap = s.snapshot;
  const stage = s.journey[s.stageIndex];
  const next = s.journey[s.stageIndex + 1];
  const runway = Number.isFinite(snap.runway) ? `${snap.runway.toFixed(1)} meses de runway` : "sin burn neto";
  return [
    w(`Ingesta · ${p}`, "08", "HECHO", `${intBetween(r, 20, 900).toLocaleString("en-US")} registros de ${low(p)} listos para cierre`),
    w(`Reporte · ${p}`, "08", "SIMULACIÓN", `Reporte de ${low(p)} por cuenta generado (simulado)`, "Escritura en borrador"),
    w(`Etapa · ${stage.label}`, "08", "HECHO", `Métrica de la etapa: ${stage.metric}`),
    w(`Clientes y MRR · ${s.name}`, "08", "SIMULACIÓN", `${snap.clients} clientes simulados · MRR ${usd(snap.mrr)} · clientes reales: 0`, "Cálculo"),
    w(`${s.name} · camino a $100K ARR`, "08", "SIMULACIÓN", `ARR simulado ${usd(snap.arr)}; $100K requiere ${accountsFor(100000, s.price)} cuentas a ${usd(s.price)}/mes`, "Cálculo"),
    w(`Éxito del cliente · ${s.name}`, "08", "HIPÓTESIS", `Churn ${pct(snap.churn)}: ${Math.max(1, Math.round(snap.clients * snap.churn))} cuentas en riesgo este mes (simulado)`),
    w(`Riesgo · ${s.profile.risks[2]} (${p})`, "08", "RIESGO", `${s.profile.risks[2]}: ${runway} para resolverlo (simulado)`),
    w(next ? `Siguiente · ${next.label}` : "Hito final", "08", "HIPÓTESIS", next ? next.objective : "Último hito del Founder Journey alcanzado (simulado)"),
    w(`Linaje · ${p}`, "08", "HECHO", `Linaje registrado para ${intBetween(r, 6, 12)} insumos de ${s.name}`),
    w(`Cierre ${s.name}`, "08", "SIMULACIÓN", `Reporte de cierre de ${s.name} firmado (simulado)`, "Escritura en borrador"),
  ];
}

function sheetA(s, procs, codes, r) {
  const monto = Math.round((s.price * intBetween(r, 30, 120)) / 100) * 100;
  return {
    title: `${capFirst(s.vertical)}: ${procs.map(low).join(", ")}`,
    rootOutput: `Recibe la operación de ${s.name} y despliega ${codes.join(", ")} en paralelo`,
    domain: `${procs.join(" · ")} · ${s.fxExposure ? "MXN (SPEI) › stablecoin › contraparte · cobertura MXN/USD" : "MXN (SPEI) · FX opcional"} · auditoría de datos`,
    rule: `Recalcula umbrales de ${low(procs[0])}, ${low(procs[1])} y ${low(procs[2])} tras cada corrida; todo ajuste queda en PROPUESTO hasta aprobación humana.`,
    scope: [
      ["Balance", `Aislado: tesorería ${s.name} (simulado)`],
      ["Permisos", "Cálculo y borrador; sin liberar fondos"],
      ["Fases", `03 ${procs[0]} · 04 ${procs[1]} · 08 ${procs[2]}`],
    ],
    orqs: [
      { code: codes[0], name: `Orquestador ${procs[0]}`, phase: "03", output: `Coordina ${low(procs[0])}: ingesta, reglas de ${s.vertical}, excepciones y propuestas`, workers: operationWorkers(s, procs[0], r) },
      { code: codes[1], name: `Orquestador ${procs[1]}`, phase: "04", output: `Concilia ${low(procs[1])} y ${s.fxExposure ? "mide la exposición FX con Pay Mex" : "cobra la suscripción por SPEI"}`, workers: controlWorkers(s, procs[1], r, monto) },
      { code: codes[2], name: `Orquestador ${procs[2]}`, phase: "08", output: `Cierra ${low(procs[2])} y reporta métricas simuladas de ${s.name}`, workers: closeWorkers(s, procs[2], r) },
    ],
  };
}

function kybWorkers(s, r, cliente) {
  const csf = intBetween(r, 86, 96);
  return [
    w("Acta constitutiva", "01", "HECHO", `Acta de ${cliente} presente en expediente demo`),
    w("Poderes del representante", "01", "HECHO", "Poder general para actos de administración presente"),
    w("RFC", "02", "HECHO", "RFC con formato válido (sintético)"),
    w("INE biométrica", "02", "SIMULACIÓN", `Coincidencia biométrica ${between(r, 0.93, 0.99).toFixed(2)} (simulado)`),
    w("Constancia de situación fiscal", "02", "RIESGO", `CSF con ${csf} días: vence la ventana de 100 días en ${100 - csf} días`),
    w("Estado de cuenta", "02", "HECHO", `Estado de cuenta con ${intBetween(r, 12, 60)} días de antigüedad`),
    w(`Contrato ${s.name}`, "02", "SIMULACIÓN", `Contrato de suscripción de ${usd(s.price)}/mes firmado (demo)`, "Escritura en borrador"),
    w("Vigencias (100 días)", "02", "SIMULACIÓN", "7 de 8 documentos dentro de 100 días", "Cálculo"),
    w("Comprobante de domicilio", "02", "RIESGO", "Falta comprobante de domicilio vigente"),
    w("Expediente persona moral", "02", "SIMULACIÓN", `Expediente L1 de ${cliente}: 7 de 8`, "Escritura en borrador"),
  ];
}

function pldWorkers(s, cliente) {
  return [
    w("Lista OFAC", "02", "SIMULACIÓN", "Sin coincidencias en lista sintética OFAC"),
    w("Personas PEP", "02", "SIMULACIÓN", "Sin coincidencias PEP (simulado)"),
    w("Lista 69-B SAT", "05", "SIMULACIÓN", `RFC de ${cliente} no aparece en 69-B demo`),
    w("LFPIORPI · umbral de aviso", "05", "HECHO", "Regla legal: umbral fijo, no editable por el agente"),
    w("Materialidad", "05", "RIESGO", `${capFirst(s.idea.split(" ").slice(0, 6).join(" "))}…: falta evidencia de servicio por cuenta`),
    w("Beneficiario controlador", "02", "HECHO", `Beneficiario controlador de ${cliente} declarado`),
    w("Consistencia CFDI", "05", "SIMULACIÓN", `CFDI de ${usd(s.price)}/mes consistente con el contrato`),
    w(`Regulación de ${s.vertical}`, "06", "RIESGO", `Regulación sectorial de ${s.vertical} por revisar con asesoría legal`),
    w(`${s.profile.risks[4]} de datos`, "06", "HIPÓTESIS", `${s.name} procesa datos de clientes: aviso de privacidad por validar`),
    w("Travel Rule", "07", "HIPÓTESIS", s.fxExposure ? "Datos de originador y beneficiario completos para la ruta stablecoin" : "Solo aplica si se activa la ruta stablecoin"),
  ];
}

function credWorkers(s, r) {
  const snap = s.snapshot;
  const pd = between(r, 2.1, 6.4);
  return [
    w("Facturación curada", "05", "SIMULACIÓN", `MRR simulado ${usd(snap.mrr)} con ${snap.clients} clientes`),
    w("Probabilidad de incumplimiento", "06", "HIPÓTESIS", `PD 12 meses: ${pd.toFixed(1)}% (modelo demo)`, "Cálculo"),
    w(`Riesgo · ${s.profile.risks[5]}`, "06", "RIESGO", `Cliente principal = ${intBetween(r, 14, 26)}% del MRR de ${s.name}`, "Cálculo"),
    w("Churn", "06", "SIMULACIÓN", `Churn mensual ${pct(snap.churn)} (simulado)`, "Cálculo"),
    w("Margen bruto", "06", "SIMULACIÓN", `Margen bruto ${pct(snap.grossMargin, 0)} (simulado)`, "Cálculo"),
    w("Runway", "06", "HIPÓTESIS", Number.isFinite(snap.runway) ? `${snap.runway.toFixed(1)} meses de runway (simulado)` : "Sin burn neto en el escenario simulado", "Cálculo"),
    w("CAC", "06", "SIMULACIÓN", `CAC ${usd(snap.cac)} contra ${usd(s.price * 12)} de ingreso anual por cuenta`, "Cálculo"),
    w(`Riesgo · ${s.profile.risks[6]}`, "06", "RIESGO", `${s.profile.risks[6]} crece con cada cuenta: medir horas por ticket`),
    w(`Dictamen Pay Mex · ${s.name}`, "07", "SIMULACIÓN", "Dictamen: aprobable con 1 pendiente documental", "Escritura en borrador"),
  ];
}

function sheetB(s, r) {
  const cliente = `Pyme de ${s.vertical} (cliente demo de ${s.name})`;
  return {
    title: `Riesgo y cumplimiento de ${s.name}`,
    rootOutput: `Revisa a ${s.name} y a sus clientes: KYB, PLD y crédito en paralelo`,
    domain: `KYB de clientes de ${s.vertical} · LFPIORPI, OFAC, PEP, 69-B · ${s.profile.risks.slice(3, 5).join(", ").toLowerCase()} · crédito`,
    rule: `Propone umbrales de alerta para ${s.name} ante falsos positivos; nunca altera por sí solo una regla legal o regulatoria.`,
    scope: [
      ["Balance", `Ninguno: Pay Mex no toca fondos de ${s.name}`],
      ["Permisos", "Lectura de expediente; borrador de dictamen"],
      ["Fases", `01/02 KYB · 05 Fiscal SAT · 06 Regulación de ${s.vertical}`],
    ],
    orqs: [
      { code: "KYB", name: `Orquestador KYB · ${s.name}`, phase: "02", output: `Arma el expediente de ${cliente}`, workers: kybWorkers(s, r, cliente) },
      { code: "PLD", name: `Orquestador PLD · ${s.vertical}`, phase: "05", output: `Cruza listas y valida la materialidad de ${s.name}`, workers: pldWorkers(s, cliente) },
      { code: "CRED", name: `Orquestador Crédito · ${s.name}`, phase: "06", output: `Califica el riesgo de ${s.name} con sus métricas simuladas`, workers: credWorkers(s, r) },
    ],
  };
}

/**
 * Enjambre de 33 + 33 agentes de una startup, listo para `el.enjambre = enjambreDe(s)`.
 * @param {object} s startup del portafolio
 */
export function enjambreDe(s) {
  const r = mulberry32(hashString(`enjambre:${s.slug}`));
  const procs = processesFromIdea(s.idea);
  const codes = processCodes(procs);
  const short = (t) => (t.length > 22 ? `${t.slice(0, 21).trimEnd()}…` : t);
  return Object.freeze({
    a: sheetA(s, procs, codes, r),
    b: sheetB(s, r),
    phases: { "03": short(procs[0]), "04": short(procs[1]), "08": short(procs[2]) },
  });
}

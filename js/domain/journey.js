// Plantilla obligatoria del Founder Journey: 20 hitos en el orden del prompt maestro.
// Cada hito es un escenario de validación simulado; nunca un logro del mundo real.
import { addMonths } from "./meta.js";
import { accountsFor, minMrrFor } from "./finance.js";

const usd = (n) => `$${Math.round(n).toLocaleString("en-US")} USD`;

/**
 * month: [desde, hasta] en meses desde el inicio ficticio.
 * Las funciones reciben la startup (con price y raise) y devuelven texto.
 */
export const MILESTONES = Object.freeze([
  {
    key: "idea", label: "IDEA", month: [1, 1],
    objective: () => "Confirmar un dolor frecuente y definir ICP y métrica principal.",
    action: () => "Entrevistar 20 clientes potenciales; documentar 3 problemas frecuentes; definir ICP y métrica principal.",
    metric: () => "Entrevistados que confirman el mismo dolor (de 20).",
    result: () => "8 de 20 confirman el mismo dolor.",
    evidence: () => "Notas de entrevistas y cartas de intención.",
    risk: () => "Sesgo de confirmación en entrevistas; muestra pequeña.",
    next: () => "Construir un prototipo del flujo principal con datos sintéticos.",
  },
  {
    key: "producto", label: "PRODUCTO", month: [2, 2],
    objective: () => "Validar que el flujo principal se completa sin ayuda.",
    action: () => "Prototipo funcional con un flujo principal y datos sintéticos.",
    metric: () => "Usuarios de prueba que completan el flujo; tiempo mediano de tarea.",
    result: () => "5 usuarios de prueba completan el flujo; tiempo de tarea mediano menor a 10 minutos.",
    evidence: () => "Grabaciones de sesiones de prueba (con consentimiento) y registro de tareas.",
    risk: () => "Prototipo que resuelve el caso feliz pero no los datos reales.",
    next: () => "Contactar prospectos cualificados para demos.",
  },
  {
    key: "dist1", label: "DISTRIBUCIÓN 1", month: [3, 3],
    objective: () => "Primeras entrevistas, lista de espera o canal inicial.",
    action: () => "Contacto directo con 50 prospectos cualificados.",
    metric: () => "Demos agendadas y pilotos exploratorios.",
    result: () => "10 demos y 3 pilotos exploratorios.",
    evidence: () => "CRM con prospectos, fechas de demo y minutas.",
    risk: () => "Canal no repetible: depende del fundador.",
    next: () => "Diseñar un primer experimento de adquisición repetible.",
  },
  {
    key: "dist2", label: "DISTRIBUCIÓN 2", month: [4, 4],
    objective: () => "Primer experimento repetible de adquisición.",
    action: () => "Publicar una guía práctica y activar referidos de usuarios piloto.",
    metric: () => "Visitas relevantes, registros y demos.",
    result: () => "100 visitas relevantes, 12 registros y 4 demos.",
    evidence: () => "Analítica web sin datos personales innecesarios; registro de referidos.",
    risk: () => "Tráfico poco cualificado.",
    next: () => "Probar un canal de alianzas.",
  },
  {
    key: "dist3", label: "DISTRIBUCIÓN 3", month: [5, 5],
    objective: () => "Canal con primeras conversiones.",
    action: () => "Probar un canal de alianzas con 5 despachos, consultores o proveedores sectoriales.",
    metric: () => "Aliados activos y oportunidades generadas.",
    result: () => "2 aliados activos y 5 oportunidades.",
    evidence: () => "Acuerdos de colaboración firmados y oportunidades atribuidas.",
    risk: () => "Conflictos de incentivos con aliados.",
    next: () => "Documentar caso de uso y mejorar onboarding.",
  },
  {
    key: "dist4", label: "DISTRIBUCIÓN 4", month: [6, 6],
    objective: () => "Canal con retención inicial.",
    action: () => "Documentar caso de uso y mejorar onboarding.",
    metric: () => "Clientes de pago y retención mensual inicial.",
    result: () => "3 clientes de pago y retención mensual inicial del 85% (muestra pequeña; no concluyente).",
    evidence: () => "Facturas emitidas y uso registrado en el producto.",
    risk: () => "Muestra pequeña: la retención no es concluyente.",
    next: () => "Alcanzar el primer ingreso recurrente de $1K ARR.",
  },
  {
    key: "arr1k", label: "$1K ARR", month: [7, 7],
    objective: () => `ARR de al menos ${usd(1000)}.`,
    action: (s) => `Con ${usd(s.price)}/mes, objetivo mínimo de ${accountsFor(1000, s.price)} cuentas equivalentes; MRR objetivo mínimo aproximado de ${usd(minMrrFor(1000))}.`,
    metric: () => "ARR = MRR × 12 (no es efectivo cobrado).",
    result: () => "Primer ingreso recurrente validado (simulado).",
    evidence: () => "Contratos o suscripciones activas y cobros conciliados.",
    risk: () => "Confundir ARR con caja cobrada.",
    next: () => "Incorporar la primera persona al equipo según el cuello de botella.",
  },
  {
    key: "hire1", label: "PRIMERA CONTRATACIÓN", month: [9, 9],
    objective: () => "Liberar el cuello de botella principal.",
    action: () => "Incorporar una persona de producto/implementación o ventas según el cuello de botella.",
    metric: () => "Costo total mensual y responsabilidades definidas.",
    result: () => "1 contratación; definir costo total y responsabilidades.",
    evidence: () => "Descripción de puesto, contrato y plan de 90 días.",
    risk: () => "Contratar antes de tener caja suficiente.",
    next: () => "Preparar un objetivo hipotético de fundraising.",
  },
  {
    key: "fundraising", label: "FUNDRAISING", month: [10, 12],
    objective: (s) => `Objetivo hipotético de ${usd(s.raise)} pre-semilla para 12-18 meses de runway.`,
    action: () => "Preparar data room, pitch y uso de fondos; sujeto a validación, dilución y condiciones.",
    metric: () => "Conversaciones calificadas y términos recibidos (no es ingreso).",
    result: () => "No se asume cierre de ronda. Financiamiento ≠ ingresos; valuación ≠ caja.",
    evidence: () => "Term sheets firmados y fondos recibidos en cuenta, si los hubiera.",
    risk: () => "Dilución excesiva o distracción del fundador.",
    next: () => "Alcanzar $10K ARR.",
  },
  {
    key: "arr10k", label: "$10K ARR", month: [12, 12],
    objective: () => `ARR de ${usd(10000)}.`,
    action: (s) => `A ${usd(s.price)}/mes se requieren ${accountsFor(10000, s.price)} cuentas equivalentes; MRR objetivo mínimo aproximado de ${usd(minMrrFor(10000))}.`,
    metric: () => "Cuentas activas × precio mensual × 12.",
    result: () => "Escenario simulado: objetivo alcanzable con el número de cuentas indicado.",
    evidence: () => "Listado de suscripciones activas conciliado con cobros.",
    risk: () => "Concentración en pocas cuentas.",
    next: () => "Medir cohortes para evaluar ajuste producto-mercado.",
  },
  {
    key: "pmf", label: "AJUSTE PRODUCTO-MERCADO (PMF)", month: [13, 15],
    objective: () => "Evidencia de uso recurrente, retención, recomendación y disposición a pagar.",
    action: () => "Medir cohortes, retención, uso semanal, conversión y recomendación.",
    metric: () => "Señal inicial de PMF solo si al menos 3 cohortes muestran uso repetido, baja de churn y entrevistas que confirman valor.",
    result: () => "60% de clientes activos semanalmente (simulado). No se declara PMF solo por ingresos.",
    evidence: () => "Curvas de retención por cohorte y entrevistas de valor.",
    risk: () => "Declarar PMF con una sola cohorte.",
    next: () => "Sistematizar outbound.",
  },
  {
    key: "dist5", label: "DISTRIBUCIÓN 5", month: [16, 16],
    objective: () => "Outbound sistemático.",
    action: () => "Sistematizar outbound con mensajes personalizados y límites anti-spam.",
    metric: () => "Prospectos por mes y demos.",
    result: () => "200 prospectos/mes y 8 demos.",
    evidence: () => "Registro de envíos con bajas respetadas y demos atribuidas.",
    risk: () => "Daño reputacional por spam.",
    next: () => "Lanzar programa de partners.",
  },
  {
    key: "dist6", label: "DISTRIBUCIÓN 6", month: [17, 17],
    objective: () => "Programa de partners con atribución clara.",
    action: () => "Lanzar programa de partners con reglas de atribución.",
    metric: () => "Partners activos y oportunidades mensuales.",
    result: () => "3 partners y 5 oportunidades mensuales.",
    evidence: () => "Contratos de partner y oportunidades atribuidas.",
    risk: () => "Doble atribución de oportunidades.",
    next: () => "Publicar benchmark sectorial.",
  },
  {
    key: "dist7", label: "DISTRIBUCIÓN 7", month: [18, 18],
    objective: () => "Contenido con datos autorizados.",
    action: () => "Publicar benchmark sectorial basado solo en datos autorizados y anonimizados.",
    metric: () => "Descargas y demos atribuibles.",
    result: () => "500 descargas y 10 demos atribuibles.",
    evidence: () => "Consentimientos de uso de datos y analítica de descargas.",
    risk: () => "Reidentificación de datos anonimizados.",
    next: () => "Escalar hacia $100K ARR.",
  },
  {
    key: "arr100k", label: "$100K ARR", month: [20, 22],
    objective: () => `ARR de ${usd(100000)}.`,
    action: (s) => `Con ${usd(s.price)}/mes se requieren ${accountsFor(100000, s.price)} cuentas equivalentes; MRR objetivo mínimo aproximado de ${usd(minMrrFor(100000))}.`,
    metric: () => "Clientes reales vs. simulados, mostrados por separado.",
    result: () => "Escenario simulado; clientes reales: 0 registrados en esta demo.",
    evidence: () => "Suscripciones activas auditadas.",
    risk: () => "Churn que borra el crecimiento.",
    next: () => "Crecer el equipo si caja y carga lo justifican.",
  },
  {
    key: "team", label: "EL EQUIPO CRECE", month: [21, 21],
    objective: () => "Equipo simulado de 4 personas.",
    action: () => "Fundador/a, ingeniería/producto, implementación y ventas/éxito del cliente. Contratar solo si la caja y la carga de trabajo lo justifican.",
    metric: () => "Costo de nómina / MRR y carga por persona.",
    result: () => "4 personas (simulado).",
    evidence: () => "Organigrama y presupuesto aprobado.",
    risk: () => "Burn que reduce el runway por debajo de 6 meses.",
    next: () => "Cerrar contratos empresariales.",
  },
  {
    key: "enterprise", label: "INGRESOS EMPRESARIALES", month: [22, 22],
    objective: () => "2 contratos anuales empresariales con SLA, seguridad, soporte y onboarding.",
    action: () => "Paquete empresarial con SLA y revisión de seguridad.",
    metric: () => "Importe simulado separado del ARR ya contabilizado (sin doble conteo).",
    result: () => "2 contratos objetivo (simulado).",
    evidence: () => "Contratos firmados y SLA vigentes.",
    risk: () => "Ciclos de venta largos y requisitos de seguridad.",
    next: () => "Formar consejo asesor.",
  },
  {
    key: "board", label: "CONSEJO DIRECTIVO / CONSEJO ASESOR", month: [23, 23],
    objective: () => "Consejo asesor inicial de 2-3 perfiles independientes.",
    action: () => "Definir mandato, conflictos de interés y cadencia. No mostrar nombres reales sin autorización.",
    metric: () => "Sesiones realizadas y decisiones documentadas.",
    result: () => "Consejo propuesto (perfiles, sin nombres).",
    evidence: () => "Actas y acuerdos de confidencialidad.",
    risk: () => "Conflictos de interés no declarados.",
    next: () => "Planear contrataciones adicionales.",
  },
  {
    key: "hires", label: "MÁS CONTRATACIONES", month: [23, 24],
    objective: () => "Hasta 2 contrataciones adicionales (hipotético).",
    action: () => "Condicionar a retención, margen bruto y runway.",
    metric: () => "Runway posterior a contratación ≥ 12 meses (supuesto).",
    result: () => "Plan hipotético; sin contrataciones reales.",
    evidence: () => "Presupuesto aprobado por consejo.",
    risk: () => "Contratar por la ronda y no por la tracción.",
    next: () => "Evaluar expansión de canal o mercado.",
  },
  {
    key: "dist8", label: "DISTRIBUCIÓN 8", month: [24, 24],
    objective: () => "Expansión de canal o mercado.",
    action: () => "Evaluar expansión geográfica o vertical adyacente solo tras demostrar retención y economía unitaria.",
    metric: () => "Segmentos validados en piloto.",
    result: () => "1 nuevo segmento validado en piloto (simulado).",
    evidence: () => "Resultados del piloto y economía unitaria por segmento.",
    risk: () => "Expandir antes de dominar el segmento inicial.",
    next: () => "Repetir el ciclo de validación en el nuevo segmento.",
  },
]);

export const MILESTONE_COUNT = MILESTONES.length;

export const STATUS = Object.freeze({
  DONE: "alcanzado (simulado)",
  CURRENT: "en curso (simulado)",
  NEXT: "pendiente",
});

/** Construye los 20 hitos de una startup a partir de su fecha de inicio ficticia y su etapa actual. */
export function buildJourney(startup, startDate, currentIndex) {
  return MILESTONES.map((m, i) => {
    const [from, to] = m.month;
    let status = STATUS.NEXT;
    if (i < currentIndex) status = STATUS.DONE;
    else if (i === currentIndex) status = STATUS.CURRENT;
    return Object.freeze({
      index: i + 1,
      key: m.key,
      label: m.label,
      month: from === to ? `Mes ${from}` : `Mes ${from}-${to}`,
      monthEnd: to,
      date: addMonths(startDate, from - 1),
      dateEnd: addMonths(startDate, to - 1),
      objective: m.objective(startup),
      action: m.action(startup),
      metric: m.metric(startup),
      result: m.result(startup),
      evidence: m.evidence(startup),
      risk: m.risk(startup),
      next: m.next(startup),
      status,
      simulated: true,
      realWorldAchieved: false,
    });
  });
}

// Economía del comportamiento aplicada de forma ética: simplificación, recordatorios, feedback,
// defaults reversibles, incentivos claros y reducción de fricción. Sin patrones oscuros,
// sin urgencia falsa, sin discriminación. Resultados SIMULADOS.
import { mulberry32, hashString, intBetween, between } from "./rng.js";

export const ETHICS = Object.freeze([
  "Sin patrones oscuros, engaño ni urgencia falsa.",
  "Sin discriminación ni explotación de vulnerabilidades.",
  "Consentimiento informado cuando se usen datos personales o se cambie la experiencia de forma material.",
  "Defaults siempre reversibles y explicados.",
  "Criterio de suspensión definido antes de empezar.",
]);

const TEMPLATES = Object.freeze([
  { principle: "Simplificación", hypothesis: "Reducir el onboarding de 7 a 3 pasos aumenta la activación.", metric: "Activación a 7 días", consent: "No requerido (mejora de UX sin datos adicionales); aviso en notas de versión." },
  { principle: "Recordatorios", hypothesis: "Un recordatorio útil antes del vencimiento reduce tareas olvidadas.", metric: "Tareas completadas a tiempo", consent: "Opt-in explícito a notificaciones." },
  { principle: "Feedback", hypothesis: "Mostrar el ahorro de tiempo estimado tras cada tarea aumenta el uso semanal.", metric: "Usuarios activos semanales", consent: "No requerido; la estimación se etiqueta como aproximada." },
  { principle: "Default reversible", hypothesis: "Activar por defecto el resumen semanal (desactivable en 1 clic) mejora la retención.", metric: "Retención a 30 días", consent: "Aviso claro y opción de desactivar visible." },
  { principle: "Incentivo claro", hypothesis: "Un mes sin costo por referido verificado aumenta referidos sin bajar la calidad.", metric: "Referidos que activan", consent: "Términos del programa visibles antes de participar." },
  { principle: "Reducción de fricción", hypothesis: "Precargar datos ya proporcionados reduce el abandono del formulario.", metric: "Formularios completados", consent: "Solo datos que el usuario ya entregó para ese fin." },
]);

/** z-test de dos proporciones; devuelve p-valor bilateral aproximado. */
export function twoProportionPValue(x1, n1, x2, n2) {
  const p1 = x1 / n1;
  const p2 = x2 / n2;
  const p = (x1 + x2) / (n1 + n2);
  const se = Math.sqrt(p * (1 - p) * (1 / n1 + 1 / n2));
  if (se === 0) return 1;
  const z = Math.abs(p1 - p2) / se;
  return 2 * (1 - normalCdf(z));
}

function normalCdf(z) {
  // Aproximación de Abramowitz-Stegun 26.2.17
  const t = 1 / (1 + 0.2316419 * z);
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return 1 - p;
}

/** Dos experimentos por startup, deterministas por nombre. */
export function experimentsFor(startup) {
  const rand = mulberry32(hashString(`exp:${startup.name}`));
  const first = Math.floor(rand() * TEMPLATES.length);
  const picks = [TEMPLATES[first], TEMPLATES[(first + 1 + Math.floor(rand() * (TEMPLATES.length - 1))) % TEMPLATES.length]];
  return picks.map((t, i) => {
    const n = intBetween(rand, 40, 220);
    const base = between(rand, 0.2, 0.55);
    const lift = between(rand, -0.04, 0.12);
    const xc = Math.round(n * base);
    const xt = Math.round(n * Math.min(0.95, base + lift));
    const pValue = twoProportionPValue(xt, n, xc, n);
    return Object.freeze({
      id: `${startup.slug}-exp-${i + 1}`,
      startup: startup.name,
      ...t,
      population: `Usuarios piloto de ${startup.name} (sintéticos), asignación aleatoria 50/50.`,
      control: "Experiencia actual",
      groupSize: n,
      controlRate: xc / n,
      treatmentRate: xt / n,
      pValue,
      stopRule: "Suspender si la métrica de quejas o bajas sube > 2 puntos o si se detecta daño a algún grupo.",
      interpretation: pValue < 0.05
        ? "Diferencia estadísticamente significativa en la simulación; replicar con datos reales antes de decidir."
        : "Sin evidencia suficiente en la simulación; muestra pequeña. No concluir.",
      limits: "Resultado simulado; muestra pequeña; posible efecto novedad; no generalizar a otros segmentos.",
      simulated: true,
    });
  });
}

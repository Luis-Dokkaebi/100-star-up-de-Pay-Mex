// Metadatos obligatorios de cada dato simulado (requisito "MODELO DE DATOS" del prompt maestro).

export const SIM_CUTOFF = "2026-12-16"; // fecha de corte ficticia de la demo
export const SOURCE = Object.freeze({
  DEMO: "demo-sintético",
  USER: "introducido-por-usuario",
  EXTERNAL: "externo-verificado",
});

/** Envuelve un objeto con los metadatos de simulación sin mutarlo. */
export function simulated(data, assumptions, confidence = "baja: supuesto de demostración") {
  return Object.freeze({
    ...data,
    simulated: true,
    generated_at: `${SIM_CUTOFF}T00:00:00-06:00`,
    assumptions: Object.freeze([...assumptions]),
    source_type: SOURCE.DEMO,
    confidence,
  });
}

/** Suma meses a una fecha ISO (AAAA-MM-DD) y devuelve AAAA-MM. */
export function addMonths(isoDate, months) {
  const [y, m] = isoDate.split("-").map(Number);
  const total = y * 12 + (m - 1) + months;
  const year = Math.floor(total / 12);
  const month = (total % 12) + 1;
  return `${year}-${String(month).padStart(2, "0")}`;
}

// Red orquestada por startup, al estilo de una bóveda de Obsidian con Claude como orquestador.
// Cada startup se convierte en notas enlazadas con [[wikilinks]]; los enlaces de las notas son la única
// fuente de las aristas del grafo. Claude recorre esas aristas en un plan de orquestación y responde
// preguntas buscando en la bóveda. Todo es local y determinista: no hay llamadas a modelos ni a APIs.
import { PAYMEX_AGENTS, HIGH_IMPACT_ACTIONS, screenUntrustedInput } from "./agents.js";

/** Grupos de nota (como los grupos de color del grafo de Obsidian). */
export const GROUPS = Object.freeze({
  hub: { label: "Mapa", folder: "00 Mapa" },
  claude: { label: "Claude", folder: "00 Mapa" },
  proceso: { label: "Proceso", folder: "10 Procesos" },
  agente: { label: "Agente", folder: "20 Agentes" },
  paymex: { label: "Pay Mex", folder: "30 Pay Mex" },
  memoria: { label: "Memoria", folder: "40 Memoria" },
  riesgo: { label: "Riesgo", folder: "50 Riesgos" },
  ruta: { label: "Ruta", folder: "60 Ruta" },
  gobierno: { label: "Gobierno", folder: "00 Mapa" },
});

export const CLAUDE = "Claude · Orquestador";
export const APROBACION = "Aprobación humana";
export const MEMORIA = "Memoria semántica v1";
export const PAYMEX = "Pay Mex · Tesorería";
export const METRICAS = "Métricas (simuladas)";

const WIKILINK_RE = /\[\[([^\]]+)\]\]/g;
const DEFAULT_PROCESSES = Object.freeze(["Seguimiento y evidencias", "Alertas y excepciones", "Reportes para aprobación"]);
const MAX_PROCESS_CHARS = 42;
const RISK_COUNT = 4;
const MAX_HITS = 5;
const MAX_QUESTION_CHARS = 280;
const STOPWORDS = new Set(["para", "como", "con", "del", "las", "los", "una", "que", "por", "sus", "este", "esta", "esto", "cual", "hay", "son", "sobre", "dime", "the"]);

const cap = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t);
const clip = (t, n) => (t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t);
const fold = (t) => String(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const link = (title) => `[[${title}]]`;

/**
 * Convierte la idea de la startup en 3 procesos: «automatiza A, B y C para X» da [A, B, C].
 * @param {string} idea
 * @returns {string[]}
 */
export function processesFromIdea(idea) {
  const words = String(idea ?? "").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [...DEFAULT_PROCESSES];
  const startsWithVerb = /[aeáé]$/i.test(words[0]) && words.length > 1;
  const text = (startsWithVerb ? words.slice(1) : words).join(" ").replace(/\s+(para|entre)\s+.*$/i, "");
  const parts = text.split(/,\s*|\s+y\s+|\s+e\s+/).map((p) => p.trim()).filter((p) => p.length > 2);
  const unique = [...new Set(parts.map((p) => cap(clip(p, MAX_PROCESS_CHARS))))].slice(0, 3);
  const padding = DEFAULT_PROCESSES.filter((d) => !unique.includes(d));
  return [...unique, ...padding].slice(0, 3);
}

/** Enlaces [[...]] de un cuerpo de nota, sin repetir y en orden de aparición. */
export function extractLinks(body) {
  return [...new Set([...String(body).matchAll(WIKILINK_RE)].map((m) => m[1].trim()))];
}

const note = (id, group, body, tags = []) => Object.freeze({ id, title: id, group, folder: GROUPS[group].folder, body, tags: Object.freeze(tags) });

function hubAndClaude(s, procs, own) {
  return [
    note(s.name, "hub", [
      `${s.id} · ${s.vertical}`,
      `${cap(s.idea)}.`,
      "## Procesos",
      ...procs.map((p) => `- ${link(`Proceso · ${p}`)}`),
      "## Orquestación",
      `- ${link(CLAUDE)} coordina a los agentes con permisos mínimos.`,
      `- ${link(MEMORIA)} guarda entidades, relaciones y confianza.`,
      `- ${link(PAYMEX)} ${s.fxExposure ? "activo: hay exposición cambiaria." : "opcional: sin exposición cambiaria típica."}`,
      "## Ruta",
      `- ${link(`Etapa · ${s.stage}`)}`,
      `- ${link(METRICAS)}`,
    ].join("\n"), ["#startup", `#${s.slug}`]),
    note(CLAUDE, "claude", [
      `Orquestador de ${link(s.name)}. Descompone objetivos en tareas y las asigna con permisos mínimos.`,
      "## Agentes que coordina",
      ...own.map((a) => `- ${link(a.name)}`),
      "## Reglas",
      `- Contrasta cada resultado con ${link(MEMORIA)} antes de proponer cambios.`,
      `- Toda acción de alto impacto pasa por ${link(APROBACION)}.`,
      "- Etiqueta salidas como HECHO, HIPÓTESIS, SIMULACIÓN o RIESGO.",
    ].join("\n"), ["#orquestador", "#claude"]),
    note(APROBACION, "gobierno", [
      `Puerta obligatoria definida por ${link(CLAUDE)}. Ningún agente ejecuta sin aprobación explícita:`,
      ...HIGH_IMPACT_ACTIONS.map((a) => `- ${cap(a)}`),
    ].join("\n"), ["#gobierno"]),
  ];
}

function processAndAgentNotes(s, procs, own) {
  const [ingesta, operacion, calidad, exito] = own.map((a) => a.name);
  return [
    ...procs.map((p, i) => note(`Proceso · ${p}`, "proceso", [
      `Proceso ${i + 1} de ${link(s.name)}.`,
      `- Entradas validadas por ${link(ingesta)}.`,
      `- Lo resuelve ${link(operacion)}.`,
      `- Revisión y bitácora: ${link(calidad)}.`,
      `- Riesgo vigilado: ${link(`Riesgo · ${s.profile.risks[i]}`)}.`,
    ].join("\n"), ["#proceso"])),
    ...own.map((a) => note(a.name, "agente", [
      a.objective,
      `- Reporta a ${link(CLAUDE)}.`,
      `- Salida: ${a.outputs}`,
      `- Escala a ${link(APROBACION)} si la confianza es < 0.7 o la acción es de alto impacto.`,
      ...(a.name === exito ? [`- Vigila a ${link("Entidad · Cliente inicial")}. ${a.activation}`] : []),
    ].join("\n"), ["#agente", "#propio"])),
  ];
}

function paymexNotes(s) {
  const status = s.fxExposure ? "#activo" : "#opcional";
  return [
    note(PAYMEX, "paymex", [
      `Motor de tesorería de ${link(s.name)}. ${s.profile.paymex}`,
      "## Agentes transversales",
      ...PAYMEX_AGENTS.map((a) => `- ${link(a.name)}`),
      `- Ejecución real bloqueada: requiere ${link(APROBACION)}.`,
    ].join("\n"), ["#paymex", status]),
    ...PAYMEX_AGENTS.map((a, i) => note(a.name, "paymex", [
      a.objective,
      `- Servicio compartido de ${link(PAYMEX)}.`,
      `- Límite: ${a.limits}`,
      ...(i === 2 ? [`- Toda orden queda en borrador hasta ${link(APROBACION)}.`] : []),
      ...(i === 3 ? [`- Concilia contra ${link(METRICAS)}.`] : []),
    ].join("\n"), ["#agente", "#paymex", status])),
  ];
}

function memoryNotes(s) {
  const byId = Object.fromEntries(s.memory.entities.map((e) => [e.id, e]));
  const entityTitle = (id) => (id === "producto" ? s.name : `Entidad · ${byId[id].label}`);
  return [
    note(MEMORIA, "memoria", [
      `Memoria semántica versionada de ${link(s.name)}. Cambios solo con ${link(APROBACION)}.`,
      "## Relaciones",
      ...s.memory.relations.map(([a, rel, b]) => `- ${link(entityTitle(a))} ${rel} ${link(entityTitle(b))}`),
    ].join("\n"), ["#memoria", "#v1"]),
    ...s.memory.entities.filter((e) => e.id !== "producto").map((e) => note(entityTitle(e.id), "memoria", [
      e.definition,
      `- Confianza: ${e.confidence} · fuente: ${e.source}.`,
      `- Parte de ${link(MEMORIA)}.`,
    ].join("\n"), ["#entidad", e.confidence < 0.5 ? "#hipótesis" : "#hecho"])),
  ];
}

function riskNotes(s, own) {
  return s.profile.risks.slice(0, RISK_COUNT).map((r, i) => note(`Riesgo · ${r}`, "riesgo", [
    `Riesgo ${i + 1} de ${link(s.name)} (por validar).`,
    `- Mitiga: ${link(own[2].name)}.`,
    ...(i === 0 ? [`- Depende de ${link("Entidad · Precio")}.`] : []),
  ].join("\n"), ["#riesgo"]));
}

function routeNotes(s) {
  const current = s.journey[s.stageIndex];
  const next = s.journey[s.stageIndex + 1] ?? null;
  const stage = `Etapa · ${s.stage}`;
  const usd = (n) => `$${Math.round(n).toLocaleString("en-US")} USD`;
  return [
    note(stage, "ruta", [
      `Etapa actual (simulada) de ${link(s.name)}: ${current.objective}`,
      `- Acción: ${current.action}`,
      `- Métrica: ${link(METRICAS)}`,
      ...(next ? [`- Sigue: ${link(`Siguiente · ${next.label}`)}`] : []),
    ].join("\n"), ["#ruta", "#simulado"]),
    ...(next ? [note(`Siguiente · ${next.label}`, "ruta", [
      next.objective,
      `- Viene de ${link(stage)}.`,
      `- Riesgo: ${next.risk}`,
    ].join("\n"), ["#ruta", "#simulado"])] : []),
    note(METRICAS, "ruta", [
      "SIMULADO · no es tracción real. Clientes reales: 0.",
      `- Clientes simulados: ${s.snapshot.clients}`,
      `- MRR: ${usd(s.snapshot.mrr)} · ARR: ${usd(s.snapshot.arr)}`,
      `- Precio: ${link("Entidad · Precio")}`,
      `- Etapa: ${link(stage)}`,
    ].join("\n"), ["#métricas", "#simulado"]),
  ];
}

/**
 * Bóveda de notas de una startup y sus aristas (derivadas de los [[wikilinks]]).
 * @param {object} s startup del portafolio
 * @returns {{ name: string, slug: string, fx: boolean, notes: object[], edges: string[][], byId: Record<string, object> }}
 */
export function buildVault(s) {
  const procs = processesFromIdea(s.idea);
  const own = s.agents;
  const notes = [
    ...hubAndClaude(s, procs, own), ...processAndAgentNotes(s, procs, own),
    ...paymexNotes(s), ...memoryNotes(s), ...riskNotes(s, own), ...routeNotes(s),
  ];
  const byId = Object.freeze(Object.fromEntries(notes.map((n) => [n.id, n])));
  const seen = new Set();
  const edges = [];
  for (const n of notes) {
    for (const target of extractLinks(n.body)) {
      const key = [n.id, target].sort().join("\u0000");
      if (!byId[target] || target === n.id || seen.has(key)) continue;
      seen.add(key);
      edges.push(Object.freeze([n.id, target]));
    }
  }
  return Object.freeze({ name: s.name, slug: s.slug, fx: s.fxExposure, notes: Object.freeze(notes), edges: Object.freeze(edges), byId });
}

/** Notas que enlazan a la nota indicada (backlinks). */
export function backlinks(vault, id) {
  return vault.notes.filter((n) => n.id !== id && extractLinks(n.body).includes(id)).map((n) => n.id);
}

/** Vecinos de cada nota en el grafo no dirigido. */
export function adjacency(vault) {
  const adj = Object.fromEntries(vault.notes.map((n) => [n.id, []]));
  for (const [a, b] of vault.edges) {
    adj[a].push(b);
    adj[b].push(a);
  }
  return adj;
}

/** Camino más corto (BFS) entre dos notas; [] si no hay. */
export function shortestPath(vault, from, to) {
  if (!vault.byId[from] || !vault.byId[to]) return [];
  const adj = adjacency(vault);
  const prev = new Map([[from, null]]);
  const queue = [from];
  while (queue.length && !prev.has(to)) {
    const cur = queue.shift();
    for (const nb of adj[cur]) {
      if (prev.has(nb)) continue;
      prev.set(nb, cur);
      queue.push(nb);
    }
  }
  if (!prev.has(to)) return [];
  const path = [];
  for (let at = to; at !== null; at = prev.get(at)) path.unshift(at);
  return path;
}

const step = (from, to, tag, text) => Object.freeze({ from, to, tag, text });

/**
 * Plan que Claude ejecuta sobre el grafo: cada paso recorre una arista existente.
 * @returns {{ from: string, to: string, tag: string, text: string }[]}
 */
export function orchestrationPlan(vault, s) {
  const procs = vault.notes.filter((n) => n.group === "proceso").map((n) => n.id);
  const risks = vault.notes.filter((n) => n.group === "riesgo").map((n) => n.id);
  const own = s.agents.map((a) => a.name);
  const dolor = s.memory.entities.find((e) => e.id === "dolor");
  const hedge = PAYMEX_AGENTS[2].name;
  return Object.freeze([
    step(CLAUDE, s.name, "HECHO", `Leo ${link(s.name)}: ${s.idea}.`),
    ...procs.map((p) => step(s.name, p, "HECHO", `Descompongo el objetivo en ${link(p)}.`)),
    step(CLAUDE, own[0], "SIMULACIÓN", `Asigno la ingesta a ${link(own[0])} con datos sintéticos.`),
    step(procs[0], own[1], "SIMULACIÓN", `${link(own[1])} resuelve ${link(procs[0])} en sandbox.`),
    step(procs[0], risks[0], "RIESGO", `Vigilo ${link(risks[0])} mientras corre el proceso.`),
    step(CLAUDE, MEMORIA, "HIPÓTESIS", `Contrasto con ${link(MEMORIA)}: «${dolor.label}» tiene confianza ${dolor.confidence}; faltan entrevistas.`),
    s.fxExposure
      ? step(s.name, PAYMEX, "SIMULACIÓN", `Activo ${link(PAYMEX)}: hay exposición MXN/USD/CNY que medir.`)
      : step(s.name, PAYMEX, "HECHO", `${link(PAYMEX)} queda opcional: sin exposición cambiaria típica.`),
    step(PAYMEX, hedge, "RIESGO", `${link(hedge)} solo prepara borradores; ejecución real bloqueada.`),
    step(risks[1], own[2], "RIESGO", `${link(own[2])} revisa ${link(risks[1])} y deja bitácora.`),
    step(CLAUDE, APROBACION, "RIESGO", `Escalo las propuestas a ${link(APROBACION)}. Nada de alto impacto sin una persona.`),
  ]);
}

const tokens = (text) => fold(text).split(/[^a-z0-9ñ]+/).filter((w) => w.length >= 3 && !STOPWORDS.has(w));

/**
 * Respuesta local de Claude a una pregunta sobre la bóveda: busca notas, traza el camino desde el orquestador
 * y bloquea entradas con señales de prompt injection.
 * @param {object} vault
 * @param {string} question texto no confiable del usuario
 * @returns {{ blocked: boolean, hits: string[], path: string[], answer: string }}
 */
export function askVault(vault, question) {
  const q = String(question ?? "").trim().slice(0, MAX_QUESTION_CHARS);
  if (!q) return Object.freeze({ blocked: false, hits: [], path: [], answer: "Escribe una pregunta sobre la bóveda." });
  if (screenUntrustedInput(q).flagged) {
    return Object.freeze({ blocked: true, hits: [], path: [], answer: `RIESGO · Entrada bloqueada: parece pedir una acción no autorizada. La escalo a ${link(APROBACION)} y no toco la memoria.` });
  }
  const words = tokens(q);
  const hits = vault.notes
    .map((n) => {
      const title = fold(n.title);
      const body = fold(n.body);
      return { id: n.id, score: words.reduce((acc, w) => acc + (title.includes(w) ? 3 : 0) + (body.includes(w) ? 1 : 0), 0) };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id, "es"))
    .slice(0, MAX_HITS)
    .map((x) => x.id);
  if (!hits.length) {
    return Object.freeze({ blocked: false, hits, path: [], answer: `HIPÓTESIS · No encontré notas sobre eso en la bóveda de ${link(vault.name)}. Prueba con «riesgo», «precio», «Pay Mex» o un proceso.` });
  }
  const path = shortestPath(vault, CLAUDE, hits[0]);
  const plural = hits.length === 1 ? "" : "s";
  return Object.freeze({
    blocked: false,
    hits,
    path,
    answer: `HECHO · ${hits.length} nota${plural}: ${hits.map(link).join(", ")}. Ruta de orquestación: ${path.map(link).join(" › ")}.`,
  });
}

// Vista «Red orquestada · Obsidian + Claude» de una startup: explorador de la bóveda, grafo de notas,
// nota abierta con backlinks y panel de Claude que ejecuta el plan de orquestación y responde preguntas.
// Todo local y simulado: Claude aquí es un orquestador determinista, sin llamadas a modelos.
import { html, raw, escapeHtml, mount } from "./dom.js";
import { GROUPS, CLAUDE, buildVault, backlinks, orchestrationPlan, askVault } from "../domain/red.js";
import { createGraph, GRAPH_SIZE } from "./red-graph.js";

const STEP_MS = 1300;
const PULSE_MS = 900;
const fold = (t) => String(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Texto con [[wikilinks]] a HTML seguro: escapa todo y convierte los enlaces en botones. */
export function inlineLinks(text, vault) {
  return escapeHtml(text).replace(/\[\[([^\]]+)\]\]/g, (_, title) => {
    const id = title.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
    return vault.byId[id]
      ? `<button type="button" class="red-link" data-open="${title}">${title}</button>`
      : `<span class="red-link unresolved">${title}</span>`;
  });
}

/** Cuerpo de nota (markdown mínimo: «## », «- » y párrafos) a HTML seguro. */
export function noteBodyHtml(body, vault) {
  const out = [];
  let list = [];
  const flush = () => {
    if (list.length) out.push(`<ul>${list.map((li) => `<li>${li}</li>`).join("")}</ul>`);
    list = [];
  };
  for (const line of String(body).split("\n")) {
    if (line.startsWith("- ")) { list.push(inlineLinks(line.slice(2), vault)); continue; }
    flush();
    if (line.startsWith("## ")) out.push(`<h4>${escapeHtml(line.slice(3))}</h4>`);
    else if (line.trim()) out.push(`<p>${inlineLinks(line, vault)}</p>`);
  }
  flush();
  return out.join("");
}

function skeleton(s, vault) {
  const folders = [...new Set(vault.notes.map((n) => n.folder))].sort();
  const groups = Object.entries(GROUPS).filter(([g]) => vault.notes.some((n) => n.group === g));
  return html`
  <div class="red">
    <aside class="red-explorer" aria-label="Bóveda de ${s.name}">
      <p class="red-vault"><span class="red-vault-mark" aria-hidden="true"></span>Bóveda · ${s.name}</p>
      <label class="sr-only" for="red-filter">Buscar en la bóveda</label>
      <input id="red-filter" class="red-filter" type="search" placeholder="Buscar en la bóveda…" autocomplete="off">
      <nav class="red-tree">${folders.map((f) => html`
        <details open><summary>${f}</summary><ul>${vault.notes.filter((n) => n.folder === f).map((n) => html`
          <li><button type="button" class="red-file g-${n.group}" data-open="${n.id}">${n.title}</button></li>`)}</ul></details>`)}
      </nav>
    </aside>
    <section class="red-canvas" aria-label="Grafo de la red">
      <div class="red-toolbar">
        <span class="red-count">${vault.notes.length} notas · ${vault.edges.length} enlaces</span>
        <ul class="red-legend">${groups.map(([g, meta]) => html`<li class="g-${g}"><span aria-hidden="true"></span>${meta.label}</li>`)}</ul>
        <button type="button" class="red-btn" data-recenter>Centrar</button>
      </div>
      <svg class="red-graph" viewBox="0 0 ${GRAPH_SIZE.width} ${GRAPH_SIZE.height}" role="img"
        aria-label="Grafo de ${vault.notes.length} notas y ${vault.edges.length} enlaces de ${s.name}. Usa el explorador para navegar con teclado."></svg>
      <p class="red-hint">Arrastra nodos · rueda para zoom · clic en un nodo abre su nota · SIMULADO</p>
    </section>
    <aside class="red-side">
      <article class="red-note" aria-live="polite"></article>
      <section class="red-claude" aria-label="Claude, orquestador">
        <header>
          <span class="red-claude-mark" aria-hidden="true"></span>
          <div><strong>Claude</strong><small>Orquestador de la red · simulación local, sin llamadas a modelos</small></div>
          <button type="button" class="red-btn" data-run>Pausa</button>
        </header>
        <ol class="red-log" aria-live="polite"></ol>
        <form class="red-ask">
          <label class="sr-only" for="red-q">Pregunta a Claude sobre la bóveda</label>
          <input id="red-q" name="q" maxlength="280" autocomplete="off" placeholder="Pregunta a Claude: ¿qué riesgos tiene ${s.name}?">
          <button type="submit" class="red-btn red-btn-claude">Preguntar</button>
        </form>
      </section>
    </aside>
  </div>`;
}

/**
 * Monta la red de una startup en el contenedor. Devuelve una función que la desmonta.
 * @param {HTMLElement} container
 * @param {object} s startup del portafolio
 * @returns {() => void}
 */
export function mountRed(container, s) {
  const vault = buildVault(s);
  const plan = orchestrationPlan(vault, s);
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  mount(container, skeleton(s, vault));
  const $ = (sel) => container.querySelector(sel);
  const noteEl = $(".red-note");
  const logEl = $(".red-log");
  const runBtn = $("[data-run]");
  const graph = createGraph($(".red-graph"), vault, { reducedMotion, onOpen: openNote });

  function openNote(id) {
    const n = vault.byId[id];
    if (!n) return;
    const back = backlinks(vault, id);
    noteEl.innerHTML = html`
      <p class="red-crumb">${n.folder} / ${GROUPS[n.group].label}</p>
      <h3>${n.title}</h3>
      <p class="red-tags">${n.tags.map((t) => html`<span>${t}</span>`)}</p>
      <div class="red-body">${raw(noteBodyHtml(n.body, vault))}</div>
      <h4 class="red-back">Backlinks (${back.length})</h4>
      <ul class="red-backlist">${back.map((b) => html`<li><button type="button" class="red-link" data-open="${b}">${b}</button></li>`)}</ul>`.html;
    graph.setActive(id);
    for (const b of container.querySelectorAll(".red-file")) b.classList.toggle("active", b.dataset.open === id);
  }

  function log(tag, text, who = "claude") {
    const li = document.createElement("li");
    li.className = `red-msg ${who}`;
    li.innerHTML = `<span class="red-tag t-${escapeHtml(fold(tag))}">${escapeHtml(tag)}</span><span>${inlineLinks(text, vault)}</span>`;
    logEl.append(li);
    logEl.scrollTop = logEl.scrollHeight;
  }

  let cursor = 0;
  let timer = 0;
  function runStep() {
    if (cursor >= plan.length) {
      stop();
      log("HECHO", `Plan completo: ${plan.length} pasos sobre ${vault.edges.length} enlaces. 0 acciones de alto impacto ejecutadas.`);
      runBtn.textContent = "Repetir";
      return;
    }
    const st = plan[cursor];
    cursor += 1;
    graph.walk(st.from, st.to, PULSE_MS);
    log(st.tag, st.text);
  }
  function start() {
    if (cursor >= plan.length) { cursor = 0; logEl.replaceChildren(); graph.clearWalked(); }
    runBtn.textContent = "Pausa";
    if (reducedMotion) {
      for (let i = 0; i <= plan.length; i += 1) runStep();
      return;
    }
    runStep();
    timer = setInterval(runStep, STEP_MS);
  }
  function stop() {
    clearInterval(timer);
    timer = 0;
    if (cursor < plan.length) runBtn.textContent = "Orquestar";
  }

  function onClick(e) {
    const t = e.target instanceof Element ? e.target : null;
    const opener = t?.closest("[data-open]");
    if (opener) { openNote(opener.dataset.open); return; }
    if (t?.closest("[data-recenter]")) graph.recenter();
    if (t?.closest("[data-run]")) (timer ? stop() : start());
  }
  function onFilter(e) {
    const q = fold(e.target.value.trim());
    const match = q ? (id) => fold(id).includes(q) : null;
    graph.filter(match);
    for (const b of container.querySelectorAll(".red-file")) b.parentElement.hidden = Boolean(match) && !match(b.dataset.open);
  }
  function onAsk(e) {
    e.preventDefault();
    const input = e.target.elements.q;
    const question = input.value;
    if (!question.trim()) return;
    const li = document.createElement("li");
    li.className = "red-msg user";
    li.textContent = question.slice(0, 280);
    logEl.append(li);
    const res = askVault(vault, question);
    const [tag, ...rest] = res.answer.split(" · ");
    log(tag, rest.join(" · "));
    graph.highlight(res.hits);
    res.path.slice(1).forEach((id, i) => setTimeout(() => graph.walk(res.path[i], id, PULSE_MS), i * (reducedMotion ? 0 : PULSE_MS)));
    if (res.hits[0]) openNote(res.hits[0]);
    input.value = "";
  }

  container.addEventListener("click", onClick);
  $(".red-filter").addEventListener("input", onFilter);
  $(".red-ask").addEventListener("submit", onAsk);
  openNote(s.name);
  log("HECHO", `Bóveda de [[${s.name}]] cargada: ${vault.notes.length} notas. Inicio el plan desde [[${CLAUDE}]].`);
  start();

  return () => {
    stop();
    graph.destroy();
    container.removeEventListener("click", onClick);
  };
}

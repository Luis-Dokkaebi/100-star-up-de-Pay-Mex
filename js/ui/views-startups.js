// Directorio (tarjetas + tabla, búsqueda y filtros) y ficha individual con Founder Journey.
import { html, raw, usd, pct, months, SIM } from "./dom.js";
import { getPortfolio, findStartup, verticals, priceBand } from "../domain/portfolio.js";
import { MILESTONES, STATUS } from "../domain/journey.js";
import { PAYMEX_AGENTS } from "../domain/agents.js";
import { accountsFor, projectArr } from "../domain/finance.js";
import { sevIcon } from "./views-home.js";
import { bindN4Cards, openN4 } from "./n4-modal.js";

const BANDS = [priceBand(79), priceBand(199), priceBand(399)];

export function directoryView(params) {
  const q = params.get("q") ?? "";
  const view = html`
  <header class="page-head">
    <h1>Directorio de 100 startups ${SIM}</h1>
    <p class="muted">Busca y filtra por vertical, cliente objetivo, etapa y modelo de ingresos.</p>
  </header>
  <form class="filters" id="filters" role="search" aria-label="Filtros del directorio">
    <label>Buscar<input type="search" name="q" value="${q}" maxlength="80" placeholder="Nombre, vertical o producto"></label>
    <label>Vertical<select name="vertical"><option value="">Todas</option>${verticals().map((v) => html`<option>${v}</option>`)}</select></label>
    <label>Cliente objetivo<select name="client"><option value="">Todos</option>${verticals().map((v) => html`<option value="${v}">Pymes de ${v}</option>`)}</select></label>
    <label>Etapa<select name="stage"><option value="">Todas</option>${MILESTONES.map((m, i) => html`<option value="${i}">${i + 1}. ${m.label}</option>`)}</select></label>
    <label>Modelo de ingresos<select name="band"><option value="">Todos (suscripción)</option>${BANDS.map((b) => html`<option>${b}</option>`)}</select></label>
    <fieldset class="toggle"><legend>Vista</legend>
      <label><input type="radio" name="mode" value="cards" checked> Tarjetas</label>
      <label><input type="radio" name="mode" value="table"> Tabla</label>
    </fieldset>
  </form>
  <p id="count" class="muted" aria-live="polite"></p>
  <div id="results"></div>`;

  const after = (root) => {
    const form = root.querySelector("#filters");
    const update = () => {
      const f = Object.fromEntries(new FormData(form).entries());
      const needle = (f.q || "").trim().toLowerCase();
      const list = getPortfolio().filter((s) =>
        (!needle || `${s.name} ${s.vertical} ${s.idea}`.toLowerCase().includes(needle)) &&
        (!f.vertical || s.vertical === f.vertical) &&
        (!f.client || s.vertical === f.client) &&
        (f.stage === "" || s.stageIndex === Number(f.stage)) &&
        (!f.band || s.priceBand === f.band));
      root.querySelector("#count").textContent = `${list.length} de 100 startups`;
      root.querySelector("#results").innerHTML = (f.mode === "table" ? table(list) : cards(list)).html;
    };
    form.addEventListener("input", update);
    form.addEventListener("submit", (e) => e.preventDefault());
    bindN4Cards(root.querySelector("#results"));
    update();
  };
  return { view, after };
}

function cards(list) {
  return html`<div class="cards">${list.map((s) => html`
    <article class="card startup-card" data-n4="${s.slug}" title="Abrir la red orquestada de ${s.name}">
      <p class="eyebrow">${s.id} · ${s.vertical}</p>
      <h2><a href="#/startup/${s.slug}">${s.name}</a></h2>
      <p>${cap(s.idea)}.</p>
      <dl class="mini">
        <div><dt>Etapa</dt><dd>${s.stage}</dd></div>
        <div><dt>Precio</dt><dd>${usd(s.price)}/mes</dd></div>
        <div><dt>ARR sim.</dt><dd>${usd(s.snapshot.arr)}</dd></div>
        <div><dt>Pay Mex</dt><dd>${s.fxExposure ? "Activo" : "Opcional"}</dd></div>
      </dl>
      <button class="btn btn-n4" type="button">Ver red orquestada · Obsidian + Claude</button>
    </article>`)}</div>`;
}

function table(list) {
  return html`<div class="table-wrap"><table class="data"><caption class="sr-only">Directorio</caption>
    <thead><tr><th scope="col">#</th><th scope="col">Startup</th><th scope="col">Vertical</th><th scope="col">Cliente objetivo</th><th scope="col">Etapa</th><th scope="col">Modelo de ingresos</th><th scope="col">ARR sim.</th></tr></thead>
    <tbody>${list.map((s) => html`<tr><td>${s.id}</td><td><a href="#/startup/${s.slug}">${s.name}</a></td><td>${s.vertical}</td><td>Pymes de ${s.vertical}</td><td>${s.stage}</td><td>Suscripción ${usd(s.price)}/mes</td><td class="num">${usd(s.snapshot.arr)}</td></tr>`)}</tbody></table></div>`;
}

const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

export function startupView(slug) {
  const s = findStartup(slug);
  if (!s) return { view: html`<h1>Startup no encontrada</h1><p><a href="#/directorio">Volver al directorio</a></p>` };
  const p = s.profile;
  const snap = s.snapshot;
  const idx = getPortfolio().indexOf(s);
  const prev = getPortfolio()[idx - 1];
  const next = getPortfolio()[idx + 1];
  const view = html`
  <nav class="crumbs" aria-label="Migas"><a href="#/directorio">Directorio</a> / ${s.name}</nav>
  <header class="page-head">
    <p class="eyebrow">${s.id} · ${s.vertical}</p>
    <h1>${s.name} ${SIM}</h1>
    <p class="lead">${cap(s.idea)}.</p>
    <div class="cta-row no-print">
      <button class="btn" type="button" data-print>Imprimir ficha</button>
      <a class="btn" href="#/inversores?s=${s.slug}">Pitch e investor room</a>
      <a class="btn" href="#/agentes?s=${s.slug}">Agentes de ${s.name}</a>
      <button class="btn btn-primary" type="button" data-n4-open>Red orquestada · Obsidian + Claude</button>
    </div>
  </header>

  <section class="kpis">
    <div class="kpi"><span class="kpi-label">Etapa simulada</span><span class="kpi-value small">${s.stageIndex + 1}. ${s.stage}</span></div>
    <div class="kpi"><span class="kpi-label">Clientes sim. (reales: 0)</span><span class="kpi-value">${snap.clients}</span></div>
    <div class="kpi"><span class="kpi-label">MRR sim.</span><span class="kpi-value">${usd(snap.mrr)}</span></div>
    <div class="kpi"><span class="kpi-label">ARR sim.</span><span class="kpi-value">${usd(snap.arr)}</span></div>
    <div class="kpi"><span class="kpi-label">Runway sim.</span><span class="kpi-value small">${months(snap.runway)}</span></div>
  </section>
  ${s.alerts.length ? html`<ul class="alerts">${s.alerts.map((a) => html`<li class="alert sev-${a.severity}"><span class="sev">${sevIcon(a.severity)} ${a.severity}</span> ${a.text}</li>`)}</ul>` : ""}

  <section class="grid-2">
    <article class="card">
      <h2>Ficha</h2>
      <dl class="facts">
        <dt>Problema</dt><dd>${p.problem}</dd>
        <dt>Solución</dt><dd>${p.solution}</dd>
        <dt>ICP</dt><dd>${p.icp}</dd>
        <dt>Propuesta de valor</dt><dd>${p.valueProposition}</dd>
        <dt>Producto</dt><dd>${p.product}</dd>
        <dt>Pricing</dt><dd>${p.pricing}</dd>
        <dt>Canales</dt><dd>${p.channels.join(" · ")}</dd>
        <dt>Competencia a investigar</dt><dd>${p.competition}</dd>
        <dt>Riesgos a validar</dt><dd>${p.risks.join(", ")}.</dd>
        <dt>Pay Mex</dt><dd>${p.paymex}</dd>
        <dt>Política de aprobación</dt><dd>${s.approvalPolicy}</dd>
      </dl>
    </article>
    <article class="card">
      <h2>Métricas simuladas</h2>
      <dl class="facts">
        <dt>Crecimiento m/m</dt><dd>${pct(snap.growth)}</dd>
        <dt>Churn mensual</dt><dd>${pct(snap.churn)}</dd>
        <dt>Margen bruto</dt><dd>${pct(snap.grossMargin)}</dd>
        <dt>CAC supuesto</dt><dd>${usd(snap.cac)}</dd>
        <dt>Equipo</dt><dd>${snap.team} persona(s)</dd>
        <dt>Caja simulada</dt><dd>${usd(snap.cash)} ${snap.raisedScenario ? "(escenario post-ronda hipotética)" : "(caja del fundador, supuesto)"}</dd>
        <dt>Burn bruto / neto</dt><dd>${usd(snap.grossBurn)} / ${usd(snap.netBurn)} por mes</dd>
        <dt>Camino a $100K ARR</dt><dd>${accountsFor(100000, s.price)} cuentas × ${usd(s.price * 12)} al año</dd>
        <dt>Fundraising hipotético</dt><dd>${usd(s.raise)} pre-semilla (objetivo, no comprometido)</dd>
      </dl>
      <details><summary>Supuestos y metadatos</summary>
        <ul class="plain small">${snap.assumptions.map((a) => html`<li>${a}</li>`)}</ul>
        <p class="small">simulated=${String(snap.simulated)} · generated_at=${snap.generated_at} · source_type=${snap.source_type} · confidence=${snap.confidence}</p>
      </details>
    </article>
  </section>

  <section class="card">
    <h2>Simulador de hitos</h2>
    <p class="muted">Edita los supuestos y recalcula ARR mes a mes. Resultado ilustrativo.</p>
    <form id="sim" class="inline-form">
      <label>Precio USD/mes<input name="price" type="number" min="1" max="100000" step="1" value="${s.price}" required></label>
      <label>Clientes iniciales<input name="clients" type="number" min="0" max="100000" step="1" value="${Math.max(snap.clients, 3)}" required></label>
      <label>Crecimiento m/m %<input name="growth" type="number" min="0" max="100" step="0.5" value="${(snap.growth * 100 || 8).toFixed(1)}" required></label>
      <label>Churn m/m %<input name="churn" type="number" min="0" max="100" step="0.5" value="${(snap.churn * 100 || 3).toFixed(1)}" required></label>
      <label>Meses<input name="months" type="number" min="1" max="36" step="1" value="24" required></label>
      <button class="btn btn-primary" type="submit">Recalcular</button>
    </form>
    <p id="sim-error" class="error" role="alert"></p>
    <div id="sim-out"></div>
  </section>

  <section class="card">
    <h2>Founder Journey ${SIM}</h2>
    <p class="muted">20 hitos con fechas simuladas desde un inicio ficticio (${s.startDate.slice(0, 7)}). Ningún hito se presenta como logrado en el mundo real.</p>
    <ol class="journey">
      ${s.journey.map((m) => html`
      <li class="ms ${m.status === STATUS.DONE ? "done" : m.status === STATUS.CURRENT ? "current" : ""}">
        <div class="ms-when"><span class="ms-num">${String(m.index).padStart(2, "0")}</span><span>${m.month}</span><time>${m.date}${m.dateEnd !== m.date ? ` → ${m.dateEnd}` : ""}</time></div>
        <div class="ms-dot" aria-hidden="true"></div>
        <div class="ms-body">
          <h3>${m.label} <span class="badge">${m.status}</span></h3>
          <dl class="facts compact">
            <dt>Objetivo</dt><dd>${m.objective}</dd>
            <dt>Acción</dt><dd>${m.action}</dd>
            <dt>Métrica</dt><dd>${m.metric}</dd>
            <dt>Resultado simulado</dt><dd>${m.result}</dd>
            <dt>Evidencia a obtener</dt><dd>${m.evidence}</dd>
            <dt>Riesgo</dt><dd>${m.risk}</dd>
            <dt>Siguiente paso</dt><dd>${m.next}</dd>
          </dl>
        </div>
      </li>`)}
    </ol>
  </section>

  <section class="card">
    <h2>Agentes</h2>
    <div class="grid-2">
      <div><h3>Propios</h3><ul class="plain">${s.agents.map((a) => html`<li><strong>${a.name}</strong> — ${a.objective}${a.activation ? html` <em>(${a.activation})</em>` : ""}</li>`)}</ul></div>
      <div><h3>Pay Mex compartidos ${s.fxExposure ? "(activos)" : "(disponibles, desactivados por defecto)"}</h3><ul class="plain">${PAYMEX_AGENTS.map((a) => html`<li><strong>${a.name}</strong> — ${a.objective}</li>`)}</ul></div>
    </div>
  </section>

  <nav class="pager no-print" aria-label="Navegación entre startups">
    ${prev ? html`<a href="#/startup/${prev.slug}">← ${prev.name}</a>` : html`<span></span>`}
    ${next ? html`<a href="#/startup/${next.slug}">${next.name} →</a>` : ""}
  </nav>`;

  const after = (root) => {
    root.querySelector("[data-print]").addEventListener("click", () => window.print());
    const n4Button = root.querySelector("[data-n4-open]");
    n4Button.addEventListener("click", () => openN4(s.slug, n4Button));
    const form = root.querySelector("#sim");
    const run = () => {
      const f = Object.fromEntries(new FormData(form).entries());
      const err = root.querySelector("#sim-error");
      if (!form.checkValidity()) { err.textContent = "Revisa los valores: todos deben ser números dentro de rango."; return; }
      err.textContent = "";
      const proj = projectArr({ price: +f.price, clients: +f.clients, growth: +f.growth / 100, churn: +f.churn / 100, months: +f.months });
      const hit = (target) => proj.find((r) => r.arr >= target)?.month;
      const fmt = (m) => (m ? `mes ${m}` : "no se alcanza en el horizonte");
      root.querySelector("#sim-out").innerHTML = html`
        <p>$1K ARR: <strong>${fmt(hit(1000))}</strong> · $10K ARR: <strong>${fmt(hit(10000))}</strong> · $100K ARR: <strong>${fmt(hit(100000))}</strong> ${SIM}</p>
        <div class="table-wrap"><table class="data compact"><thead><tr><th scope="col">Mes</th><th scope="col">Clientes</th><th scope="col">MRR</th><th scope="col">ARR</th></tr></thead>
        <tbody>${proj.map((r) => html`<tr><td>${r.month}</td><td class="num">${r.clients}</td><td class="num">${usd(r.mrr)}</td><td class="num">${usd(r.arr)}</td></tr>`)}</tbody></table></div>`.html;
    };
    form.addEventListener("submit", (e) => { e.preventDefault(); run(); });
    run();
  };
  return { view, after, title: s.name };
}

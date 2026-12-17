// Inicio (tesis) y Dashboard ejecutivo.
import { html, raw, usd, pct, months, SIM } from "./dom.js";
import { barChart, hbarList, wireCharts } from "./charts.js";
import { getPortfolio, portfolioTotals, verticals } from "../domain/portfolio.js";
import { PAYMEX_AGENTS, CORE_COMPONENTS } from "../domain/agents.js";

export function homeView() {
  const t = portfolioTotals();
  const view = html`
  <section class="hero">
    <div class="hero-brand">
      <img src="assets/brand/paymex-simbolo-negro.png" alt="Símbolo PAYMEX BTC" class="hero-symbol" width="120" height="162">
      <div>
        <p class="eyebrow">PAY MEX × 100 STARTUPS</p>
        <h1>Un portafolio de 100 startups con un motor de tesorería y agentes autoevolutivos supervisados.</h1>
        <p class="lead">Cada startup tiene producto, mercado, cliente, modelo de ingresos, agentes propios, métricas simuladas y un Founder Journey de 20 hitos: de IDEA a DISTRIBUCIÓN, $100K ARR, equipo, ingresos empresariales, consejo y nuevas contrataciones.</p>
        <p class="notice" role="note"><strong>Demostración.</strong> Todas las cifras son escenarios simulados (simulated = true), no previsiones, promesas ni tracción real. Ninguna operación financiera, contratación o publicación se ejecuta desde esta web.</p>
        <div class="cta-row">
          <a class="btn btn-primary" href="#/dashboard">Abrir dashboard</a>
          <a class="btn" href="#/directorio">Explorar las 100 startups</a>
          <a class="btn" href="#/paymex">Probar Pay Mex</a>
        </div>
      </div>
    </div>
  </section>

  <section class="grid-3">
    <article class="card">
      <h2>El portafolio</h2>
      <p><strong>${t.count}</strong> startups en <strong>${verticals().length}</strong> verticales. Precios de $79 a $499 USD por cuenta al mes; el camino a $100K ARR se calcula como cuentas × ingreso anual por cuenta.</p>
      <a href="#/directorio">Ver directorio →</a>
    </article>
    <article class="card">
      <h2>Motor Pay Mex</h2>
      <p>Exposición MXN/USD/CNY, forward por paridad cubierta, Monte Carlo con Movimiento Browniano Geométrico, VaR 95/99, prima ilustrativa, reserva y conciliación. Activo por defecto en ${t.fxActive} startups con exposición cambiaria.</p>
      <a href="#/paymex">Abrir calculadora →</a>
    </article>
    <article class="card">
      <h2>Agentes Nivel 4 supervisado</h2>
      <p>Orquestador, memoria semántica versionada, semántica recursiva, evaluador, sandbox, aprobación humana y observabilidad. ${PAYMEX_AGENTS.length} agentes Pay Mex compartidos + 4 agentes propios por startup.</p>
      <a href="#/agentes">Abrir Agent Lab →</a>
    </article>
  </section>

  <section class="card">
    <h2>Arquitectura de agentes</h2>
    <p class="muted">Nivel 4 significa coordinación, uso de herramientas autorizadas, evaluación y propuestas de mejora. No significa autonomía irrestricta.</p>
    <ol class="arch">
      ${CORE_COMPONENTS.map((c) => html`<li><strong>${c.name}</strong><span>${c.role}</span></li>`)}
    </ol>
  </section>

  <section class="card">
    <h2>Marcos de referencia</h2>
    <ul class="plain">
      <li><strong>Ben Horowitz (marco general):</strong> liderazgo en situaciones difíciles, ejecución, cultura y decisiones.</li>
      <li><strong>Y Combinator (marco general):</strong> foco en el usuario, MVP, hablar con clientes, crecimiento medible y claridad del pitch.</li>
      <li><strong>Economía del comportamiento:</strong> fricción, incentivos, arquitectura de decisiones y experimentación ética.</li>
      <li><strong>Gabriel Rodríguez García, Raúl Martínez Solares Piña, Gerardo Martínez Gil y Bitinvestment:</strong> referentes indicados por el usuario. No se atribuyen cargos, opiniones, participación, inversión ni respaldo; sus aportaciones concretas se integrarán solo con materiales verificables.</li>
    </ul>
    <p class="muted">Ninguna persona u organización nombrada invierte, participa, respalda ni ha aprobado este proyecto. Y Combinator no ha aceptado, evaluado ni respaldado ninguna startup de esta lista.</p>
  </section>

  <section class="venture-wrap" aria-label="Venture N4">
    <venture-n4 venture="15"></venture-n4>
  </section>`;
  return { view };
}

export function dashboardView() {
  const list = getPortfolio();
  const t = portfolioTotals(list);
  const byVertical = verticals()
    .map((v) => ({ label: v, value: list.filter((s) => s.vertical === v).reduce((a, s) => a + s.snapshot.arr, 0) }))
    .sort((a, b) => b.value - a.value);
  const alerts = list.flatMap((s) => s.alerts.map((a) => ({ ...a, startup: s })));
  const order = { crítico: 0, serio: 1, advertencia: 2 };
  alerts.sort((a, b) => order[a.severity] - order[b.severity]);

  const view = html`
  <header class="page-head">
    <h1>Dashboard ejecutivo ${SIM}</h1>
    <p class="muted">Datos de demostración. Clientes reales registrados: <strong>0</strong>. Datos introducidos por usuarios: solo los que captures en esta sesión. Datos externos verificados: ninguno.</p>
  </header>

  <section class="kpis" aria-label="Indicadores del portafolio">
    <div class="kpi"><span class="kpi-label">Startups</span><span class="kpi-value">${t.count}</span></div>
    <div class="kpi"><span class="kpi-label">Clientes simulados</span><span class="kpi-value">${t.clients.toLocaleString("en-US")}</span></div>
    <div class="kpi"><span class="kpi-label">MRR simulado</span><span class="kpi-value">${usd(t.mrr)}</span></div>
    <div class="kpi"><span class="kpi-label">ARR simulado (MRR × 12)</span><span class="kpi-value">${usd(t.arr)}</span></div>
    <div class="kpi"><span class="kpi-label">Runway mediano</span><span class="kpi-value">${months(t.medianRunway)}</span></div>
    <div class="kpi"><span class="kpi-label">Alertas</span><span class="kpi-value">${t.alerts}</span></div>
  </section>
  <p class="muted small">ARR es ingreso recurrente anualizado, no efectivo cobrado. El financiamiento hipotético no se suma a ingresos.</p>

  <section class="grid-2">
    <article class="card">
      <h2>Etapa actual simulada</h2>
      ${barChart(t.byStage.map((d) => ({ label: d.label, value: d.count, tip: `${d.label}: ${d.count} startups` })), { ariaLabel: "Startups por etapa del Founder Journey" })}
    </article>
    <article class="card">
      <h2>ARR simulado por vertical</h2>
      ${hbarList(topWithOther(byVertical, 12).map((d) => ({ ...d, display: usd(d.value) })), { ariaLabel: "ARR simulado por vertical" })}
      <p class="muted small">Top 12 de ${byVertical.length} verticales; el resto se agrupa en «Otras».</p>
    </article>
  </section>

  <section class="card">
    <h2>Alertas (${alerts.length})</h2>
    ${alerts.length === 0 ? html`<p>Sin alertas.</p>` : html`<ul class="alerts">
      ${alerts.slice(0, 40).map((a) => html`<li class="alert sev-${a.severity}"><span class="sev">${sevIcon(a.severity)} ${a.severity}</span> <a href="#/startup/${a.startup.slug}">${a.startup.name}</a> — ${a.text}</li>`)}
    </ul>`}
    ${alerts.length > 40 ? html`<p class="muted">Mostrando 40 de ${alerts.length}.</p>` : ""}
  </section>

  <section class="card">
    <h2>Las 100 startups ${SIM}</h2>
    <div class="table-wrap">
    <table class="data" id="dash-table">
      <caption class="sr-only">Métricas simuladas por startup</caption>
      <thead><tr>
        ${COLS.map((c) => html`<th scope="col"><button type="button" data-sort="${c.key}">${c.label}</button></th>`)}
      </tr></thead>
      <tbody>${rows(list)}</tbody>
    </table>
    </div>
  </section>`;

  const after = (root) => {
    wireCharts(root);
    let dir = 1;
    let last = null;
    root.querySelectorAll("[data-sort]").forEach((btn) => btn.addEventListener("click", () => {
      const col = COLS.find((c) => c.key === btn.dataset.sort);
      dir = last === col.key ? -dir : 1;
      last = col.key;
      const sorted = [...list].sort((a, b) => {
        const x = col.get(a);
        const y = col.get(b);
        return (typeof x === "string" ? x.localeCompare(y, "es") : x - y) * dir;
      });
      root.querySelector("#dash-table tbody").innerHTML = rows(sorted).html;
    }));
  };
  return { view, after };
}

const COLS = [
  { key: "id", label: "#", get: (s) => s.n },
  { key: "name", label: "Startup", get: (s) => s.name },
  { key: "vertical", label: "Vertical", get: (s) => s.vertical },
  { key: "stage", label: "Etapa", get: (s) => s.stageIndex },
  { key: "clients", label: "Clientes", get: (s) => s.snapshot.clients },
  { key: "mrr", label: "MRR", get: (s) => s.snapshot.mrr },
  { key: "arr", label: "ARR", get: (s) => s.snapshot.arr },
  { key: "growth", label: "Crec. m/m", get: (s) => s.snapshot.growth },
  { key: "runway", label: "Runway", get: (s) => (Number.isFinite(s.snapshot.runway) ? s.snapshot.runway : 999) },
  { key: "alerts", label: "Alertas", get: (s) => s.alerts.length },
];

function rows(list) {
  return raw(list.map((s) => html`<tr>
    <td>${s.id}</td>
    <td><a href="#/startup/${s.slug}">${s.name}</a></td>
    <td>${s.vertical}</td>
    <td>${s.stageIndex + 1}. ${s.stage}</td>
    <td class="num">${s.snapshot.clients}</td>
    <td class="num">${usd(s.snapshot.mrr)}</td>
    <td class="num">${usd(s.snapshot.arr)}</td>
    <td class="num">${pct(s.snapshot.growth)}</td>
    <td class="num">${months(s.snapshot.runway)}</td>
    <td class="num">${s.alerts.length}</td>
  </tr>`.html).join(""));
}

function topWithOther(rows, n) {
  const head = rows.slice(0, n);
  const rest = rows.slice(n);
  const other = rest.reduce((a, r) => a + r.value, 0);
  return rest.length ? [...head, { label: `Otras (${rest.length})`, value: other }] : head;
}

export const sevIcon = (sev) => ({ crítico: "⛔", serio: "▲", advertencia: "●" }[sev] ?? "●");

// Investor room, Auditoría (bitácora append-only + aprobaciones) y Exportación.
import { html, usd, pct, SIM, announce } from "./dom.js";
import { getPortfolio, findStartup, portfolioTotals } from "../domain/portfolio.js";
import { toCSV, toJSON, download } from "../domain/export.js";
import { audit, listApprovals, decideApproval } from "./state.js";

export function investorView(params) {
  const s = findStartup(params.get("s") ?? "") ?? getPortfolio()[0];
  const t = portfolioTotals();
  const p = s.pitch;
  const view = html`
  <header class="page-head">
    <h1>Investor room ${SIM}</h1>
    <p class="notice" role="note">Material de práctica de pitch. Toda tracción es simulada. El financiamiento se expresa como objetivo hipotético y uso de fondos, no como inversión comprometida. Y Combinator no ha aceptado, evaluado ni respaldado ninguna startup de esta lista.</p>
  </header>
  <section class="card">
    <h2>Tesis del portafolio</h2>
    <p>100 startups B2B que comparten una capa de agentes supervisados y un motor de exposición cambiaria. Mercado: pymes de ${new Set(getPortfolio().map((x) => x.vertical)).size} verticales, a validar con datos bottom-up. Tracción simulada agregada: ${usd(t.arr)} ARR en escenarios de demostración (clientes reales: 0). Riesgos: disposición a pagar, ejecución en paralelo, regulación financiera y calidad de datos.</p>
  </section>
  <form class="filters no-print"><label>Startup <select id="inv-pick">${getPortfolio().map((x) => html`<option value="${x.slug}" ${x.slug === s.slug ? "selected" : ""}>${x.id} · ${x.name}</option>`)}</select></label>
    <button class="btn" type="button" data-print>Imprimir pitch</button></form>
  <section class="card">
    <h2>Pitch · ${s.name}</h2>
    <dl class="facts">
      <dt>Problema</dt><dd>${p.problem}</dd>
      <dt>Usuario inicial</dt><dd>${p.initialUser}</dd>
      <dt>Solución</dt><dd>${p.solution}</dd>
      <dt>Por qué ahora</dt><dd>${p.whyNow}</dd>
      <dt>Producto demo</dt><dd>${p.demo}</dd>
      <dt>Tracción</dt><dd>${p.traction} ${SIM}</dd>
      <dt>Modelo de negocio</dt><dd>${p.businessModel}</dd>
      <dt>Mercado</dt><dd>${p.market}</dd>
      <dt>Competencia</dt><dd>${p.competition}</dd>
      <dt>Ventaja técnica</dt><dd>${p.edge}</dd>
      <dt>Aprendizaje de clientes</dt><dd>${p.learning}</dd>
      <dt>Equipo por contratar</dt><dd>${p.hiring}</dd>
      <dt>Riesgos</dt><dd>${p.risks}</dd>
    </dl>
    <h3>Uso de fondos · objetivo hipotético ${usd(s.raise)}</h3>
    <table class="data compact"><thead><tr><th scope="col">Destino</th><th scope="col">%</th><th scope="col">Monto</th></tr></thead>
      <tbody>${p.useOfFunds.map((u) => html`<tr><td>${u.label}</td><td class="num">${pct(u.share, 0)}</td><td class="num">${usd(u.amount)}</td></tr>`)}</tbody></table>
    <h3>Pitch de 60 segundos</h3>
    <blockquote>${p.script}</blockquote>
  </section>`;
  const after = (root) => {
    root.querySelector("#inv-pick").addEventListener("change", (e) => { location.hash = `#/inversores?s=${encodeURIComponent(e.target.value)}`; });
    root.querySelector("[data-print]").addEventListener("click", () => window.print());
  };
  return { view, after };
}

export function auditView() {
  const view = html`
  <header class="page-head">
    <h1>Auditoría</h1>
    <p class="muted">Bitácora append-only encadenada con SHA-256, guardada solo en este navegador. No existe opción para editar ni borrar eventos.</p>
  </header>
  <section class="card">
    <h2>Aprobaciones</h2>
    <form id="reviewer" class="inline-form" novalidate>
      <label>Responsable que revisa (rol o iniciales)<input name="reviewer" maxlength="60" required pattern="[A-Za-zÁÉÍÓÚÑáéíóúñ .\\-]{2,60}" placeholder="p. ej. Tesorería"></label>
    </form>
    <div id="approvals"></div>
  </section>
  <section class="card">
    <h2>Bitácora</h2>
    <div class="cta-row"><button class="btn" type="button" id="verify">Verificar integridad</button><button class="btn" type="button" id="export-audit">Exportar bitácora (JSON)</button></div>
    <p id="verify-out" aria-live="polite"></p>
    <div id="log"></div>
  </section>`;

  const after = (root) => {
    const reviewerForm = root.querySelector("#reviewer");
    const paint = () => {
      const items = [...listApprovals()].reverse();
      root.querySelector("#approvals").innerHTML = (items.length === 0
        ? html`<p class="muted">Sin solicitudes. Se crean desde Agent Lab (memoria semántica) o Pay Mex (propuesta de cobertura).</p>`
        : html`<div class="table-wrap"><table class="data"><thead><tr><th scope="col">Solicitud</th><th scope="col">Tipo</th><th scope="col">Objetivo</th><th scope="col">Resumen</th><th scope="col">Estado</th><th scope="col">Decisión</th></tr></thead><tbody>
          ${items.map((a) => html`<tr><td>${a.id}<br><small>${a.requested_at}</small></td><td>${a.kind}</td><td>${a.target}</td><td>${a.summary}</td><td>${a.status}${a.reviewer ? html`<br><small>${a.reviewer} · ${a.decided_at}</small>` : ""}</td>
            <td>${a.status === "pendiente" ? html`<button class="btn small" type="button" data-decide="aprobada" data-id="${a.id}">Aprobar</button> <button class="btn small" type="button" data-decide="rechazada" data-id="${a.id}">Rechazar</button>` : "—"}</td></tr>`)}
          </tbody></table></div><p class="muted small">Aprobar una propuesta de cobertura solo registra la decisión: no existe conexión para enviar órdenes.</p>`).html;
      const events = [...audit.list()].reverse();
      root.querySelector("#log").innerHTML = (events.length === 0 ? html`<p class="muted">Sin eventos todavía.</p>` : html`<div class="table-wrap"><table class="data compact"><thead><tr><th scope="col">#</th><th scope="col">Marca de tiempo</th><th scope="col">Responsable</th><th scope="col">Acción</th><th scope="col">Objetivo</th><th scope="col">Detalle</th><th scope="col">Hash</th></tr></thead><tbody>
        ${events.map((e) => html`<tr><td>${e.seq}</td><td>${e.ts}</td><td>${e.actor}</td><td>${e.action}</td><td>${e.target}</td><td class="small">${e.detail}</td><td><code title="${e.hash}">${e.hash.slice(0, 12)}…</code></td></tr>`)}
      </tbody></table></div>`).html;
    };
    paint();
    root.querySelector("#approvals").addEventListener("click", async (e) => {
      const btn = e.target.closest("[data-decide]");
      if (!btn) return;
      if (!reviewerForm.checkValidity()) { reviewerForm.reportValidity(); return; }
      const reviewer = reviewerForm.reviewer.value.trim();
      await decideApproval(btn.dataset.id, btn.dataset.decide, reviewer);
      announce(`Solicitud ${btn.dataset.decide}`);
      paint();
    });
    root.querySelector("#verify").addEventListener("click", async () => {
      const r = await audit.verify();
      root.querySelector("#verify-out").textContent = r.ok ? `✓ Cadena íntegra (${audit.list().length} eventos).` : `⛔ Cadena alterada en el evento ${r.brokenAt}.`;
    });
    root.querySelector("#export-audit").addEventListener("click", () => download("auditoria-paymex100.json", toJSON(audit.list()), "application/json"));
  };
  return { view, after };
}

const STARTUP_COLUMNS = [
  { key: "id", label: "id" },
  { key: "name", label: "nombre" },
  { key: "vertical", label: "vertical" },
  { key: "idea", label: "idea_producto" },
  { key: "price", label: "precio_usd_mes" },
  { key: "raise", label: "objetivo_ronda_hipotetico_usd" },
  { key: "stage", label: "etapa_simulada" },
  { label: "clientes_simulados", get: (s) => s.snapshot.clients },
  { label: "clientes_reales", get: (s) => s.snapshot.realClients },
  { label: "mrr_usd", get: (s) => s.snapshot.mrr },
  { label: "arr_usd", get: (s) => s.snapshot.arr },
  { label: "churn_mensual", get: (s) => s.snapshot.churn.toFixed(4) },
  { label: "runway_meses", get: (s) => (Number.isFinite(s.snapshot.runway) ? s.snapshot.runway.toFixed(1) : "sin burn neto") },
  { label: "paymex_activo", get: (s) => (s.fxExposure ? "si" : "no") },
  { label: "simulated", get: () => "true" },
  { label: "source_type", get: (s) => s.snapshot.source_type },
  { label: "generated_at", get: (s) => s.snapshot.generated_at },
];

const MILESTONE_COLUMNS = ["startup", "index", "label", "month", "date", "objective", "action", "metric", "result", "evidence", "risk", "next", "status"]
  .map((k) => ({ key: k, label: k }));

export function exportView() {
  const view = html`
  <header class="page-head"><h1>Exportación</h1><p class="muted">Descargas generadas en tu navegador. Todos los datos están marcados como simulados.</p></header>
  <section class="cards">
    <article class="card"><h2>Startups (CSV)</h2><p>100 filas con métricas simuladas y metadatos.</p><button class="btn btn-primary" type="button" data-export="startups-csv">Descargar CSV</button></article>
    <article class="card"><h2>Founder Journey (CSV)</h2><p>2,000 hitos (100 × 20).</p><button class="btn btn-primary" type="button" data-export="journey-csv">Descargar CSV</button></article>
    <article class="card"><h2>Portafolio completo (JSON)</h2><p>Fichas, hitos, agentes, memoria, experimentos y pitch.</p><button class="btn btn-primary" type="button" data-export="all-json">Descargar JSON</button></article>
    <article class="card"><h2>Reporte imprimible</h2><p>Abre la ficha de una startup o el investor room y usa «Imprimir».</p><a class="btn" href="#/startup/${getPortfolio()[0].slug}">Ir a una ficha</a></article>
  </section>`;
  const after = (root) => {
    root.addEventListener("click", async (e) => {
      const kind = e.target.closest("[data-export]")?.dataset.export;
      if (!kind) return;
      const list = getPortfolio();
      if (kind === "startups-csv") download("startups-paymex100.csv", toCSV(list, STARTUP_COLUMNS), "text/csv;charset=utf-8");
      if (kind === "journey-csv") download("founder-journey-paymex100.csv", toCSV(list.flatMap((s) => s.journey.map((m) => ({ ...m, startup: s.name }))), MILESTONE_COLUMNS), "text/csv;charset=utf-8");
      if (kind === "all-json") download("portafolio-paymex100.json", toJSON({ simulated: true, generated_at: list[0].snapshot.generated_at, startups: list }), "application/json");
      await audit.append({ actor: "usuario", action: "exportación", target: kind, detail: "Descarga local" });
      announce("Descarga generada");
    });
  };
  return { view, after };
}

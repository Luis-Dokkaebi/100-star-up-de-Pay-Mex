// Pay Mex: calculadora demostrativa de escenarios MXN/USD/CNY. Ejecución real bloqueada.
import { html, mxn, pct, SIM, announce } from "./dom.js";
import { barChart, wireCharts } from "./charts.js";
import { DEMO_MARKET, runScenario, kellyFraction, LIMITS } from "../domain/fx.js";
import { PAYMEX_AGENTS } from "../domain/agents.js";
import { audit, requestApproval } from "./state.js";

export function paymexView() {
  const m = DEMO_MARKET;
  const view = html`
  <header class="page-head">
    <h1>Pay Mex · motor de tesorería ${SIM}</h1>
    <p class="notice" role="note"><strong>Demostración técnica.</strong> Datos sintéticos y cotizaciones de prueba. No es asesoría ni oferta de cobertura, custodia o cambio de divisas. Antes de operar se requieren licencias, regulación aplicable en México y otras jurisdicciones, AML/KYC, protección al consumidor, privacidad, fiscalidad, contratos, reservas, custodia, auditoría y análisis de contraparte. <strong>La ejecución real está bloqueada.</strong></p>
  </header>

  <section class="grid-2">
    <form class="card" id="fx" novalidate>
      <h2>Escenario de factura</h2>
      <div class="form-grid">
        <label>Moneda de la factura<select name="currency"><option value="USD">USD</option><option value="CNY">CNY</option></select></label>
        <label>Monto de la factura<input name="invoice" type="number" min="1" max="${LIMITS.maxInvoice}" step="any" value="180000" required></label>
        <label>Spot (MXN por unidad) <small>prueba o ingresado</small><input name="spot" type="number" step="any" min="0.0001" value="${m.spotUsdMxn}" required></label>
        <label>Plazo (días)<input name="days" type="number" min="1" max="365" step="1" value="60" required></label>
        <label>Tasa MXN anual<input name="rMxn" type="number" step="any" value="${m.rMxn}" required></label>
        <label>Tasa extranjera anual (USD o CNY)<input name="rForeign" type="number" step="any" value="${m.rUsd}" required></label>
        <label>Volatilidad σ anual<input name="sigma" type="number" step="any" min="0" value="${m.sigma}" required></label>
        <label>Deriva μ anual<input name="mu" type="number" step="any" value="${m.mu}" required></label>
        <label>Trayectorias Monte Carlo<input name="paths" type="number" min="100" max="${LIMITS.maxPaths}" step="100" value="10000" required></label>
        <label>Recargo de prima (0–1)<input name="loading" type="number" min="0" max="1" step="any" value="0.15" required></label>
        <label>Saldo de reserva (MXN)<input name="reserveBalance" type="number" min="0" step="any" value="250000" required></label>
        <label>Semilla<input name="seed" type="number" step="1" value="42" required></label>
      </div>
      <p class="muted small">Origen de los datos: ${m.source_type}. Al cambiar a CNY se cargan spot y tasa CNY de prueba.</p>
      <ul id="fx-errors" class="error" role="alert"></ul>
      <button class="btn btn-primary" type="submit">Calcular escenario</button>
    </form>
    <div class="card" id="fx-out" aria-live="polite"><p class="muted">Calcula un escenario para ver resultados.</p></div>
  </section>

  <section class="grid-2">
    <form class="card" id="kelly">
      <h2>Kelly fraccional (ilustrativo)</h2>
      <p class="muted">f* = c × [(p × b − q) / b], con c = 0.25 según el PDF. <strong>No es permiso automático para tomar posiciones</strong>: requiere validación de idoneidad, límites y autorización.</p>
      <div class="form-grid">
        <label>p (probabilidad de acierto)<input name="p" type="number" min="0" max="1" step="0.01" value="0.55" required></label>
        <label>b (ganancia neta por unidad)<input name="b" type="number" min="0.01" step="0.01" value="1" required></label>
        <label>c (fracción)<input name="c" type="number" min="0" max="1" step="0.05" value="0.25" required></label>
      </div>
      <button class="btn" type="submit">Calcular</button>
      <p id="kelly-out" aria-live="polite"></p>
    </form>
    <article class="card">
      <h2>Fuentes de excedente (hipótesis)</h2>
      <ul class="plain">
        <li>Diferencial de tasas cubierto.</li>
        <li>Spread institucional frente a minorista.</li>
        <li>Reserva no utilizada bajo supuestos de siniestralidad.</li>
      </ul>
      <p class="muted">Son hipótesis económicas sujetas a costos, pérdidas, liquidez, regulación y validación. Nunca ganancias garantizadas.</p>
      <h3>Limitación importante</h3>
      <p class="muted">La Ley de los Grandes Números diversifica riesgos independientes. Todas las facturas MXN/USD dependen del mismo tipo de cambio: ese riesgo es sistémico y no se diversifica sumando importadores. El VaR de la mutualidad debe calcularse sobre la exposición agregada.</p>
    </article>
  </section>

  <section class="card">
    <h2>Agentes Pay Mex (servicios compartidos)</h2>
    <div class="cards">${PAYMEX_AGENTS.map((a) => html`
      <article class="card inner">
        <h3>${a.name}</h3><p>${a.objective}</p>
        <dl class="facts compact"><dt>Salida</dt><dd><code>${a.outputs}</code></dd><dt>Límites</dt><dd>${a.limits}</dd><dt>Responsable</dt><dd>${a.owner}</dd></dl>
      </article>`)}</div>
  </section>`;

  const after = (root) => {
    const form = root.querySelector("#fx");
    let last = null;
    form.currency.addEventListener("change", () => {
      const cny = form.currency.value === "CNY";
      form.spot.value = cny ? m.spotCnyMxn : m.spotUsdMxn;
      form.rForeign.value = cny ? m.rCny : m.rUsd;
    });
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const res = runScenario(Object.fromEntries(new FormData(form).entries()));
      const errs = root.querySelector("#fx-errors");
      errs.innerHTML = html`${res.errors.map((x) => html`<li>${x}</li>`)}`.html;
      if (!res.ok) return;
      last = res;
      root.querySelector("#fx-out").innerHTML = resultHtml(res).html;
      wireCharts(root.querySelector("#fx-out"));
      await audit.append({ actor: "Agente 1 · Ingesta y Actuarial", action: "escenario calculado", target: `factura ${res.inputs.currency} ${res.inputs.invoice}`, detail: `F=${res.forward.toFixed(4)} VaR99=${res.var99.toFixed(0)} MXN cobertura=${Number.isFinite(res.coverage) ? res.coverage.toFixed(2) : "∞"}` });
      if (res.halted) await audit.append({ actor: "Agente 4 · Conciliación y Auditoría", action: "emisiones simuladas detenidas", target: "fondo de reserva", detail: "Saldo de reserva < VaR 99" });
      root.querySelector("#hedge")?.addEventListener("click", async () => {
        await requestApproval({ kind: "propuesta de cobertura", target: `factura ${last.inputs.currency} ${last.inputs.invoice}`, summary: `Forward teórico ${last.forward.toFixed(4)} a ${last.inputs.days} días (solo instrucción borrador)`, payload: null });
        announce("Propuesta enviada a aprobación humana. No se envió ninguna orden.");
        root.querySelector("#hedge-msg").textContent = "Propuesta registrada como PENDIENTE en Auditoría. No se envió ninguna orden: la ejecución real está bloqueada.";
      });
    });
    form.requestSubmit();

    const k = root.querySelector("#kelly");
    k.addEventListener("submit", (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(k).entries());
      const out = root.querySelector("#kelly-out");
      try {
        const frac = kellyFraction(+f.p, +f.b, +f.c);
        out.textContent = `f* = ${pct(frac, 2)} del capital asignable (ilustrativo; requiere idoneidad, límites y autorización).`;
      } catch (err) {
        out.textContent = err.message;
      }
    });
  };
  return { view, after };
}

function resultHtml(r) {
  const cur = r.inputs.currency;
  return html`
    <h2>Resultado ${SIM}</h2>
    <dl class="facts">
      <dt>Exposición al spot</dt><dd>${mxn(r.exposureMxnSpot)}</dd>
      <dt>Forward teórico (paridad cubierta)</dt><dd>${r.forward.toFixed(4)} MXN/${cur} · puntos ${r.forwardPoints >= 0 ? "+" : ""}${r.forwardPoints.toFixed(4)}</dd>
      <dt>Exposición al forward</dt><dd>${mxn(r.exposureMxnForward)}</dd>
      <dt>Pérdida esperada del fondo</dt><dd>${mxn(r.expectedLoss)}</dd>
      <dt>Prima ilustrativa</dt><dd>${mxn(r.premium)} (${pct(r.premiumPct, 2)} de la factura)</dd>
      <dt>VaR 95% / 99% ilustrativo</dt><dd>${mxn(r.var95)} / ${mxn(r.var99)}</dd>
      <dt>Reserva sugerida (VaR 99)</dt><dd>${mxn(r.reserveSuggested)}</dd>
      <dt>Conciliación</dt><dd>${Number.isFinite(r.coverage) ? `${pct(r.coverage, 0)} de cobertura` : "sin pérdida en cola"} · ${r.halted
        ? html`<strong class="sev-crítico">⛔ Agente 4 detiene nuevas emisiones simuladas</strong>`
        : html`<span>✓ Umbral cubierto</span>`}</dd>
      <dt>Tipo de cambio terminal P5 / P50 / P95</dt><dd>${r.rateP05.toFixed(3)} / ${r.rateP50.toFixed(3)} / ${r.rateP95.toFixed(3)}</dd>
    </dl>
    ${barChart(r.histogram.map((b) => ({ label: b.from.toFixed(2), value: b.count, tip: `${b.from.toFixed(3)}–${b.to.toFixed(3)}: ${b.count} trayectorias` })), { ariaLabel: "Distribución del tipo de cambio terminal", labelEvery: 4, height: 200 })}
    <p class="muted small">${r.inputs.paths.toLocaleString("en-US")} trayectorias MBG, semilla ${r.inputs.seed}. Pérdida del fondo = factura × max(S_T − F, 0).</p>
    <div class="cta-row">
      <button class="btn" type="button" id="hedge">Preparar propuesta de cobertura (requiere aprobación)</button>
    </div>
    <p class="muted small">Ejecución real: no disponible en esta demo (requiere conexión autorizada, revisión legal y aprobación humana).</p>
    <p id="hedge-msg" class="muted"></p>`;
}


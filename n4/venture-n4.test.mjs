// Pruebas del núcleo de venture-n4.js (datos, economía, mapa del fundador, mapa VC, fondo).
// Ejecutar: node --test n4/venture-n4.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const src = readFileSync(new URL("./venture-n4.js", import.meta.url), "utf8");
const ctx = {};
vm.createContext(ctx);
vm.runInContext(src, ctx);
const C = ctx.VentureN4Core;

test("define 22 experiencias con ids únicos", () => {
  assert.equal(C.V.length, 22);
  assert.equal(new Set(C.V.map((v) => v.id)).size, 22);
  assert.ok(["13A", "13B", "13C"].every((id) => C.V.some((v) => v.id === id)));
});

test("cada venture tiene orquestador con 4–8 agentes, validador y aprobación humana", () => {
  for (const v of C.V) {
    assert.ok(v.ag.length >= 4 && v.ag.length <= 8, v.id);
    v.ag.forEach((a) => assert.equal(a.length, 5, `${v.id} agente incompleto`));
    assert.equal(new Set(v.ag.map((a) => a[0])).size, v.ag.length, `${v.id} agentes repetidos`);
    assert.ok(v.validador && v.gate, v.id);
    assert.equal(v.phone.campos.length, 4, v.id);
  }
});

test("mapa del fundador: 20 hitos, estados válidos, sin COMPLETADO sin evidencia", () => {
  for (const v of C.V) {
    const h = C.founderMap(v);
    assert.equal(h.length, 20, v.id);
    h.forEach((x) => {
      assert.ok(C.ESTADOS.includes(x.estado), `${v.id} estado ${x.estado}`);
      ["titulo", "evidencia", "responsable", "metrica", "coste", "riesgo", "accion"].forEach((k) => assert.ok(x[k], `${v.id} hito ${x.n} sin ${k}`));
      if (x.estado === "COMPLETADO") assert.doesNotMatch(x.evidencia, /^(sin|pendiente|no )/i, `${v.id} hito ${x.n}`);
    });
    const p = C.progreso(h);
    assert.equal(p.hechos, h.filter((x) => x.estado === "COMPLETADO").length);
    assert.ok(p.pct < 100, "el progreso no puede estar completo sin evidencia de ingresos");
  }
});

test("los hitos de ARR son objetivos ilustrativos, nunca completados", () => {
  for (const v of C.V) {
    C.founderMap(v).filter((x) => /ARR/.test(x.titulo)).forEach((x) => assert.notEqual(x.estado, "COMPLETADO", `${v.id} hito ${x.n}`));
  }
});

test("ventures reguladas tienen un hito BLOQUEADO", () => {
  C.V.filter((v) => v.regulado).forEach((v) => assert.ok(C.founderMap(v).some((x) => x.estado === "BLOQUEADO"), v.id));
});

test("calc aplica las fórmulas del mandato", () => {
  const s = { arpa: 100, cac: 600, margen: 0.8, churn: 0.02, lp: 0.2, pc: 0.5, c12: 10, c24: 30 };
  const c = C.calc(s);
  assert.equal(c.mrr12, 1000);
  assert.equal(c.arr12, 12000);
  assert.equal(c.arr24, 36000);
  assert.equal(c.ltv, 100 * 0.8 * 50);
  assert.equal(c.ltvCac, 4000 / 600);
  assert.equal(c.payback, 600 / 80);
  assert.equal(c.leads12, 100);
});

test("escenarios ordenan ARR: conservador < base < favorable", () => {
  for (const v of C.V) {
    const [a, b, f] = ["conservador", "base", "favorable"].map((e) => C.calc(C.supuestos(v, e)).arr12);
    assert.ok(a < b && b < f, v.id);
  }
});

test("sensibilidad es 3×3 y crece con ARPA", () => {
  const g = C.sensibilidad(C.supuestos(C.V[0], "base"));
  assert.equal(g.length, 3);
  g.forEach((r) => assert.equal(r.length, 3));
  assert.ok(g[2][1] > g[0][1]);
});

test("mapa VC tiene secciones A–H y aclara que no hay venta", () => {
  for (const v of C.V) {
    const m = C.vcMap(v);
    ["A", "B", "C", "D", "F", "G", "H"].forEach((k) => assert.ok(m[k], `${v.id} sin ${k}`));
    assert.equal(m.D.canales.length, 4);
    assert.ok(m.G.some((r) => /no están en venta/.test(r[1])));
    assert.ok(Math.abs(m.F.uso.reduce((a, r) => a + r[1], 0) - 1) < 1e-9);
  }
});

test("solo las ventures quant tienen fondo conceptual", () => {
  assert.equal(JSON.stringify(C.V.filter((v) => v.quant).map((v) => v.id).sort()), JSON.stringify(["04", "06", "07", "08"]));
});

test("fondo simulado es determinista y neto ≤ bruto", () => {
  const p = { aum: 1e7, mgmt: 0.02, perf: 0.2, slippageBps: 10, volObjetivo: 0.4, seed: 7 };
  const a = C.fondo(p);
  const b = C.fondo(p);
  assert.equal(a.navFinal, b.navFinal);
  assert.ok(a.navFinal <= a.navBruto);
  assert.ok(a.maxDD <= 0);
  assert.ok(a.neto.cvar95 >= a.neto.var95, "CVaR (pérdida esperada en cola) ≥ VaR");
});

test("ningún texto promete rendimientos ni afirma clientes o alianzas", () => {
  const prohibido = /(rendimiento garantizado|garantizamos|alpha garantizad|clientes pagadores verificados|alianza firmada|ventaja cu[aá]ntica demostrada)/i;
  assert.doesNotMatch(JSON.stringify(C.V), prohibido);
});

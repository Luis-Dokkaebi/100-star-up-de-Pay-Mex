// Pruebas del enjambre Dualidad N4 a la medida de cada startup. Ejecutar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { getPortfolio, findStartup } from "../js/domain/portfolio.js";
import { enjambreDe, processCodes } from "../js/domain/enjambre.js";

const src = readFileSync(new URL("../n4/dualidad-n4.js", import.meta.url), "utf8");
const ctx = {};
vm.createContext(ctx);
vm.runInContext(src, ctx);
const C = ctx.DualidadN4Core;
const portfolio = getPortfolio();

const modelOf = (s) => {
  const perfil = C.resolvePerfil({ empresa: s.name, vertical: s.vertical, idea: s.idea, fx: s.fxExposure, numero: String(s.n) });
  return C.applyCustom(C.buildSheets(perfil), enjambreDe(s));
};

test("las 100 startups producen un enjambre válido de 33 + 33 agentes", () => {
  for (const s of portfolio) {
    const spec = enjambreDe(s);
    assert.ok(C.validCustomSheet(spec.a, new Set(["03", "04", "07", "08"])), `${s.name}: hoja 1 inválida`);
    assert.ok(C.validCustomSheet(spec.b, new Set(["01", "02", "05", "06", "07"])), `${s.name}: hoja 2 inválida`);
    const m = modelOf(s);
    for (const sheet of [m.a, m.b]) {
      assert.equal(sheet.agents.length, 33);
      assert.equal(new Set(sheet.agents.map((a) => a.id)).size, 33, `${s.name}: ids repetidos`);
    }
  }
});

test("los nodos llevan nombres y datos de cada startup", () => {
  const s = findStartup("aduanaflow");
  const m = modelOf(s);
  const orqLabels = Array.from(m.a.agents.filter((a) => a.kind === "orq"), (a) => a.id.split("-").pop());
  assert.deepEqual(orqLabels, processCodes(["Expedientes", "Clasificación documental", "Seguimiento aduanero"]));
  assert.ok(m.a.agents.some((a) => a.name === "Ingesta · Clasificación documental"));
  assert.ok(m.a.agents.some((a) => a.name === "Agente de ingesta · Expedientes"));
  assert.ok(m.a.agents.some((a) => a.output.includes(`${s.snapshot.clients} clientes simulados`)));
  assert.ok(m.a.title.includes("expedientes"));
  assert.equal(m.phases.find((p) => p.id === "03").name, "Expedientes");
  assert.equal(m.a.scope[2][1], "03 Expedientes · 04 Clasificación documental · 08 Seguimiento aduanero");
  assert.ok(m.b.agents.some((a) => a.name === "Contrato ADUANAFLOW"));
});

test("dos startups distintas no comparten casi nombres de nodos de la hoja 1", () => {
  const a = modelOf(findStartup("aduanaflow")).a.agents.map((x) => x.name);
  const b = modelOf(findStartup("clinicflow")).a.agents.map((x) => x.name);
  const shared = a.filter((n) => b.includes(n));
  assert.ok(shared.length <= 2, `demasiados nombres compartidos: ${shared.join(", ")}`);
});

test("Pay Mex FX solo aparece activo con exposición cambiaria", () => {
  const fx = modelOf(findStartup("aduanaflow")).a.agents.map((a) => a.name);
  const local = modelOf(portfolio.find((s) => !s.fxExposure)).a.agents.map((a) => a.name);
  assert.ok(fx.includes("Exposición MXN/USD"));
  assert.ok(!local.includes("Exposición MXN/USD"));
  assert.ok(local.includes("Pay Mex · FX opcional"));
});

test("un enjambre inválido no rompe la consola: se usa el de por defecto", () => {
  const s = findStartup("rutacarga");
  const perfil = C.resolvePerfil({ empresa: s.name, vertical: s.vertical, idea: s.idea, fx: s.fxExposure, numero: "3" });
  const base = C.buildSheets(perfil);
  const broken = { a: { orqs: [{ code: "x", workers: [] }] }, b: { orqs: "<script>" } };
  const m = C.applyCustom(base, broken);
  assert.deepEqual(m.a.agents.map((a) => a.id), base.a.agents.map((a) => a.id));
  assert.deepEqual(m.b.agents.map((a) => a.id), base.b.agents.map((a) => a.id));
  assert.equal(C.applyCustom(base, null), base);
});

test("los códigos de proceso son únicos y cortos", () => {
  assert.deepEqual(processCodes(["Contratos", "Contratación", "De proveedores"]), ["CONT", "CON2", "PROV"]);
  for (const s of portfolio) {
    const ids = modelOf(s).a.agents.filter((a) => a.kind === "orq").map((a) => a.id.split("-").pop());
    assert.equal(new Set(ids).size, 3, s.name);
    for (const c of ids) assert.match(c, /^[A-Z0-9]{2,6}$/);
  }
});

// Pruebas del núcleo de dualidad-n4.js (perfiles, 33 agentes por hoja, reductor, propuestas, canal).
// Ejecutar: node --test n4/dualidad-n4.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const src = readFileSync(new URL("./dualidad-n4.js", import.meta.url), "utf8");
const ctx = {};
vm.createContext(ctx);
vm.runInContext(src, ctx);
const C = ctx.DualidadN4Core;

const EMPRESAS = [
  { empresa: "ADUANAFLOW", vertical: "comercio exterior", idea: "automatiza expedientes, clasificación documental y seguimiento aduanero para importadores", fx: true, numero: "1" },
  { empresa: "AGROTRAZA", vertical: "agrotech", idea: "trazabilidad de cosechas, insumos, entregas y pagos agrícolas", fx: false, numero: "12" },
  { empresa: "STARTUPOS 100", vertical: "startup operations", idea: "administra métricas, experimentos y hitos de startups", fx: false, numero: "100" },
];

const allModels = () => [
  ...Object.keys(C.SITIOS).map((sitio) => C.buildSheets(C.resolvePerfil({ sitio }))),
  ...EMPRESAS.map((e) => C.buildSheets(C.resolvePerfil(e))),
];

test("cada hoja tiene 33 agentes: 1 raíz, 3 orquestadores y 29 trabajadores con ids únicos", () => {
  for (const m of allModels()) {
    for (const sheet of [m.a, m.b]) {
      assert.equal(sheet.agents.length, C.TOTAL_AGENTS, sheet.root);
      assert.equal(sheet.agents.filter((a) => a.kind === "root").length, 1);
      assert.equal(sheet.agents.filter((a) => a.kind === "orq").length, 3);
      assert.equal(sheet.agents.filter((a) => a.kind === "worker").length, 29);
      assert.equal(new Set(sheet.agents.map((a) => a.id)).size, 33, `${sheet.root} ids repetidos`);
      for (const a of sheet.agents) {
        assert.ok(C.TAGS.includes(a.tag), `${a.id} etiqueta inválida`);
        assert.match(a.phase, /^0[1-8]$/);
        assert.ok(a.output && a.permission, a.id);
        if (a.kind === "worker") assert.ok(sheet.agents.some((o) => o.id === a.orq && o.kind === "orq"), `${a.id} sin orquestador`);
      }
    }
  }
});

test("todos los sitios tienen nombres de hoja propios y adaptan su expediente", () => {
  const roots = new Set();
  for (const sitio of Object.keys(C.SITIOS)) {
    const p = C.resolvePerfil({ sitio });
    const m = C.buildSheets(p);
    roots.add(`${m.a.root}/${m.b.root}`);
    assert.equal(m.expediente.length, 7);
    assert.match(m.expediente[0][1], /^OP-[A-Z]{2}-\d{4}$/);
    assert.ok(m.a.agents.some((a) => a.name.includes(p.procesos[0])), `${sitio} sin procesos propios`);
    assert.equal(m.phases.length, 8);
  }
  assert.equal(roots.size, Object.keys(C.SITIOS).length, "dos sitios comparten nombres de hoja");
});

test("el atributo sitio acepta &amp; y mayúsculas", () => {
  const p = C.resolvePerfil({ sitio: "Pay Mex Triple · Risk &amp; Treasury" });
  assert.equal(p.a[0], "Treasury");
});

test("un sitio desconocido obtiene un perfil genérico válido", () => {
  const m = C.buildSheets(C.resolvePerfil({ sitio: "Pay Mex Nuevo", modulo: "Pagos" }));
  assert.equal(m.a.agents.length, 33);
  assert.equal(m.a.root, "Nuevo");
});

test("la idea de la empresa se convierte en 3 procesos", () => {
  assert.deepEqual([...C.procesosDeIdea(EMPRESAS[0].idea)], ["Expedientes", "Clasificación documental", "Seguimiento aduanero"]);
  assert.deepEqual([...C.procesosDeIdea(EMPRESAS[1].idea)], ["Trazabilidad de cosechas", "Insumos", "Entregas"]);
  assert.equal(C.procesosDeIdea("").length, 3);
  assert.equal(C.procesosDeIdea("predice mantenimiento a partir de lecturas").length, 3);
});

test("cada empresa usa sus procesos en la hoja 1 y Pay Mex supervisa en la hoja 2", () => {
  const p = C.resolvePerfil(EMPRESAS[0]);
  const m = C.buildSheets(p);
  assert.equal(m.a.root, "ADUANAFLOW");
  assert.equal(m.b.root, "Pay Mex");
  assert.ok(p.aduana);
  assert.equal(p.opId, "OP-ADUA-0407");
  assert.ok(m.a.agents.some((a) => a.name === "Validación · Clasificación documental"));
  assert.ok(m.b.agents.some((a) => a.name === "Pedimento aduanal"));
  const local = C.buildSheets(C.resolvePerfil(EMPRESAS[2]));
  assert.ok(!local.b.agents.some((a) => a.name === "Pedimento aduanal"));
});

test("el reductor corre 33 pasos, genera 3 propuestas y no muta el estado", () => {
  const m = C.buildSheets(C.resolvePerfil({ sitio: "Pay Mex Gamma" }));
  const s0 = C.initialState("a");
  let s = C.reduce(m, s0, { type: "start" });
  assert.equal(s0.running, false);
  for (let i = 0; i < 40; i++) s = C.reduce(m, s, { type: "tick" });
  assert.equal(s.step, 33);
  assert.equal(s.running, false);
  assert.equal(s.log.length, 33);
  assert.equal(s.proposals.length, 3);
  assert.ok(s.proposals.every((p) => p.status === "PROPUESTO"));
  const decided = C.reduce(m, s, { type: "decide", proposalId: s.proposals[0].id, approve: true });
  assert.equal(decided.proposals[0].status, "APROBADO");
  assert.equal(s.proposals[0].status, "PROPUESTO");
  const again = C.reduce(m, decided, { type: "decide", proposalId: s.proposals[0].id, approve: false });
  assert.equal(again.proposals[0].status, "APROBADO", "una decisión no se puede revertir");
});

test("reiniciar conserva propuestas y sube la corrida; velocidad solo 1, 2 o 4", () => {
  const m = C.buildSheets(C.resolvePerfil({ sitio: "Pay Mex Safe" }));
  let s = C.reduce(m, C.initialState("b"), { type: "step" });
  assert.equal(s.step, 1);
  s = C.reduce(m, s, { type: "reset" });
  assert.equal(s.step, 0);
  assert.equal(s.run, 2);
  assert.equal(C.reduce(m, s, { type: "speed", speed: 3 }).speed, 1);
  assert.equal(C.reduce(m, s, { type: "speed", speed: 4 }).speed, 4);
  assert.equal(C.tickMs(2), 450);
});

test("ninguna propuesta de aprendizaje toca una regla legal bloqueada", () => {
  const legal = /LFPIORPI|OFAC|PEP|69-B|Travel Rule/;
  for (const m of allModels()) {
    for (const sheet of [m.a, m.b]) {
      const props = sheet.proposals(1);
      assert.equal(props.length, 3);
      for (const p of props) assert.ok(!legal.test(p.parameter), p.parameter);
    }
  }
});

test("parseControl rechaza mensajes externos inválidos", () => {
  assert.deepEqual({ ...C.parseControl({ type: "start" }) }, { type: "start" });
  assert.deepEqual({ ...C.parseControl({ type: "speed", speed: 2 }) }, { type: "speed", speed: 2 });
  assert.equal(C.parseControl({ type: "speed", speed: 9 }), null);
  assert.equal(C.parseControl({ type: "decide", proposalId: "A1-1" }), null);
  assert.equal(C.parseControl("start"), null);
  assert.equal(C.parseControl(null), null);
});

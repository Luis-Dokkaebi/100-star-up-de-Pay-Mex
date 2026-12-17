// Extrae las 100 fichas del prompt maestro a js/data/startups.js.
// Uso: node scripts/extract-startups.mjs <ruta-al-prompt.txt>
import { readFileSync, writeFileSync } from "node:fs";

const src = process.argv[2];
if (!src) throw new Error("Falta la ruta al prompt maestro");
const text = readFileSync(src, "utf8");
const blocks = text.split(/\n(?=\d{3}\. )/).slice(1);
const num = (s) => Number(s.replace(/[$,]/g, ""));

const rows = blocks.map((b) => {
  const head = b.match(/^(\d{3})\. (.+)$/m);
  const vertical = b.match(/^Vertical: (.+)\.$/m);
  const idea = b.match(/^Idea y producto: (.+)\.$/m);
  const price = b.match(/^Pricing simulado: (\$[\d,]+) USD/m);
  const raise = b.match(/^09 FUNDRAISING .*?(\$[\d,]+) USD/m);
  if (!head || !vertical || !idea || !price || !raise) throw new Error("Ficha incompleta: " + b.slice(0, 40));
  return { n: Number(head[1]), name: head[2].trim(), vertical: vertical[1], idea: idea[1], price: num(price[1]), raise: num(raise[1]) };
});
if (rows.length !== 100) throw new Error(`Se esperaban 100 fichas, hay ${rows.length}`);

const out = `// Generado por scripts/extract-startups.mjs desde el prompt maestro (v1.0, 16-dic-2026).
// Campos que varían por ficha: nombre, vertical, idea, precio mensual (USD) y objetivo hipotético de ronda (USD).
// Todo lo demás se deriva en js/domain/*. Datos de demostración: simulated = true.
export const STARTUPS_RAW = Object.freeze([
${rows.map((r) => "  " + JSON.stringify(r)).join(",\n")}
]);
`;
writeFileSync(new URL("../js/data/startups.js", import.meta.url), out);
console.log("OK", rows.length);

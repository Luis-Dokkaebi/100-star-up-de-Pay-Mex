// Generadores pseudoaleatorios deterministas: la misma semilla produce la misma demo.

/** Hash FNV-1a de 32 bits para derivar semillas estables desde texto. */
export function hashString(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32: devuelve una función que produce uniformes en [0, 1). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Normal estándar por Box-Muller a partir de un generador uniforme. */
export function normalFrom(rand) {
  let u = 0;
  while (u === 0) u = rand();
  const v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** Entero uniforme en [min, max]. */
export function intBetween(rand, min, max) {
  return min + Math.floor(rand() * (max - min + 1));
}

/** Real uniforme en [min, max). */
export function between(rand, min, max) {
  return min + rand() * (max - min);
}

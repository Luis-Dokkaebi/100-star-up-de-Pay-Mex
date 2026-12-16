// Bitácora append-only con encadenamiento de hashes SHA-256.
// No existe API para editar ni borrar eventos; verify() detecta cualquier alteración.

const GENESIS = "0".repeat(64);

async function sha256Hex(text) {
  const data = new TextEncoder().encode(text);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

const canonical = (e) => JSON.stringify([e.seq, e.ts, e.actor, e.action, e.target, e.detail, e.prev]);

/** Almacenamiento en memoria (pruebas) o localStorage (navegador). */
export function memoryStorage() {
  let raw = null;
  return { load: () => raw, save: (text) => { raw = text; } };
}

export function browserStorage(key = "paymex100.audit.v1") {
  return {
    load: () => globalThis.localStorage?.getItem(key) ?? null,
    save: (text) => globalThis.localStorage?.setItem(key, text),
  };
}

export function createAuditLog(storage) {
  let events = [];
  try {
    const parsed = JSON.parse(storage.load() || "[]");
    events = Array.isArray(parsed) ? parsed : [];
  } catch {
    events = [];
  }

  return Object.freeze({
    /** Copia inmutable de los eventos. */
    list: () => events.map((e) => Object.freeze({ ...e })),

    /** Agrega un evento al final de la cadena. */
    async append({ actor, action, target, detail }) {
      if (!actor || !action) throw new Error("actor y action son obligatorios");
      const prev = events.length ? events[events.length - 1].hash : GENESIS;
      const base = {
        seq: events.length + 1,
        ts: new Date().toISOString(),
        actor: String(actor).slice(0, 120),
        action: String(action).slice(0, 120),
        target: String(target ?? "").slice(0, 200),
        detail: String(detail ?? "").slice(0, 2000),
        prev,
      };
      const event = Object.freeze({ ...base, hash: await sha256Hex(canonical(base)) });
      events = [...events, event];
      storage.save(JSON.stringify(events));
      return event;
    },

    /** Recalcula la cadena completa. Devuelve { ok, brokenAt }. */
    async verify() {
      let prev = GENESIS;
      for (const e of events) {
        if (e.prev !== prev || (await sha256Hex(canonical(e))) !== e.hash) return { ok: false, brokenAt: e.seq };
        prev = e.hash;
      }
      return { ok: true, brokenAt: null };
    },
  });
}

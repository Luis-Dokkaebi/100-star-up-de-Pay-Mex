// Estado local del navegador: bitácora, aprobaciones y versiones de memoria semántica.
// Datos introducidos por el usuario se guardan solo en este navegador (localStorage).
import { createAuditLog, browserStorage } from "../domain/audit.js";

export const audit = createAuditLog(browserStorage());

const APPROVALS_KEY = "paymex100.approvals.v1";
const MEMORY_KEY = "paymex100.memory.v1";

function readJson(key, fallback) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || "null");
    return v ?? fallback;
  } catch {
    return fallback;
  }
}
const writeJson = (key, value) => localStorage.setItem(key, JSON.stringify(value));

/** Aprobaciones: { id, kind, target, summary, status: pendiente|aprobada|rechazada, requested_at, decided_at } */
export function listApprovals() {
  return readJson(APPROVALS_KEY, []);
}

export async function requestApproval({ kind, target, summary, payload }) {
  const item = {
    id: `apr-${Date.now().toString(36)}`,
    kind, target, summary, payload,
    status: "pendiente",
    requested_at: new Date().toISOString(),
    decided_at: null,
  };
  writeJson(APPROVALS_KEY, [...listApprovals(), item]);
  await audit.append({ actor: "sistema", action: "aprobación solicitada", target, detail: `${kind}: ${summary}` });
  return item;
}

export async function decideApproval(id, decision, reviewer) {
  const items = listApprovals();
  const item = items.find((a) => a.id === id);
  if (!item || item.status !== "pendiente") return null;
  const decided = { ...item, status: decision, decided_at: new Date().toISOString(), reviewer };
  writeJson(APPROVALS_KEY, items.map((a) => (a.id === id ? decided : a)));
  await audit.append({ actor: reviewer, action: `aprobación ${decision}`, target: item.target, detail: `${item.kind}: ${item.summary}` });
  if (decision === "aprobada" && item.kind === "memoria semántica") appendMemoryVersion(item.target, item.payload);
  return decided;
}

/** Historial de versiones de memoria por startup (las anteriores se conservan). */
export function memoryHistory(slug, initial) {
  const all = readJson(MEMORY_KEY, {});
  return all[slug] ?? [initial];
}

function appendMemoryVersion(slug, version) {
  const all = readJson(MEMORY_KEY, {});
  const history = all[slug] ?? [];
  writeJson(MEMORY_KEY, { ...all, [slug]: [...history, { ...version, approved: true }] });
}

export function ensureMemoryBase(slug, initial) {
  const all = readJson(MEMORY_KEY, {});
  if (!all[slug]) writeJson(MEMORY_KEY, { ...all, [slug]: [initial] });
}

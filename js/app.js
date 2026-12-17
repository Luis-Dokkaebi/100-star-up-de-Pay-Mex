// Enrutador por hash. Cada vista devuelve { view, after?, title? }.
import { mount } from "./ui/dom.js";
import { homeView, dashboardView } from "./ui/views-home.js";
import { directoryView, startupView } from "./ui/views-startups.js";
import { paymexView } from "./ui/views-paymex.js";
import { labView, behaviorView } from "./ui/views-lab.js";
import { investorView, auditView, exportView } from "./ui/views-ops.js";

const ROUTES = {
  "": [homeView, "Inicio"],
  dashboard: [dashboardView, "Dashboard"],
  directorio: [directoryView, "Directorio"],
  paymex: [paymexView, "Pay Mex"],
  agentes: [labView, "Agent Lab"],
  comportamiento: [behaviorView, "Economía del comportamiento"],
  inversores: [investorView, "Investor room"],
  auditoria: [auditView, "Auditoría"],
  exportar: [exportView, "Exportar"],
};

const BASE_TITLE = "100-star-up-de-Pay-Mex · PAY MEX × 100 Startups";

function parseHash() {
  const raw = location.hash.replace(/^#\/?/, "");
  const [path, query = ""] = raw.split("?");
  const parts = path.split("/").filter(Boolean).map(decodeURIComponent);
  return { parts, params: new URLSearchParams(query) };
}

function render() {
  const { parts, params } = parseHash();
  const main = document.getElementById("main");
  let result;
  let label;
  if (parts[0] === "startup" && parts[1]) {
    result = startupView(parts[1]);
    label = result.title ?? "Startup";
  } else {
    const route = ROUTES[parts[0] ?? ""] ?? null;
    if (!route) {
      main.innerHTML = '<h1>Página no encontrada</h1><p><a href="#/">Ir al inicio</a></p>';
      return;
    }
    result = route[0](params);
    label = route[1];
  }
  mount(main, result.view);
  result.after?.(main);
  document.title = `${label} · ${BASE_TITLE}`;
  document.querySelectorAll("[data-nav]").forEach((a) => {
    const target = a.getAttribute("href").replace(/^#\/?/, "");
    a.toggleAttribute("aria-current", target === (parts[0] ?? "") || (target === "directorio" && parts[0] === "startup"));
  });
  document.getElementById("nav")?.classList.remove("open");
  main.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

document.getElementById("menu")?.addEventListener("click", () => {
  const nav = document.getElementById("nav");
  const open = nav.classList.toggle("open");
  document.getElementById("menu").setAttribute("aria-expanded", String(open));
});

window.addEventListener("hashchange", render);
window.addEventListener("error", (e) => {
  const main = document.getElementById("main");
  if (main && !main.dataset.failed) {
    main.dataset.failed = "1";
    const p = document.createElement("p");
    p.className = "error";
    p.textContent = `Ocurrió un error al mostrar esta sección. Recarga la página. (${e.message})`;
    main.prepend(p);
  }
});
render();

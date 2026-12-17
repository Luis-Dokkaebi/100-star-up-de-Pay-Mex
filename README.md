# 100-star-up-de-Pay-Mex

**PAY MEX × 100 Startups**: aplicación web que presenta y opera (en simulación) un portafolio de 100 startups. Cada startup tiene producto, mercado, cliente, modelo de ingresos, agentes propios, métricas simuladas y un Founder Journey de 20 hitos. Dos capacidades transversales:

- **Pay Mex**: motor de tesorería y exposición cambiaria (paridad cubierta, Movimiento Browniano Geométrico, Monte Carlo, VaR 95/99, prima ilustrativa, reserva, conciliación y Kelly fraccional).
- **Agentes autoevolutivos, Nivel 4 supervisado**: orquestador, memoria semántica versionada, semántica recursiva, evaluador, sandbox, aprobación humana, observabilidad y protección contra prompt injection.

> **Demostración.** Todas las cifras son escenarios simulados (`simulated: true`), no previsiones, promesas ni tracción real. No hay conexiones externas: ninguna operación FX, transferencia, contratación ni publicación se ejecuta desde esta web. Ninguna persona u organización nombrada en el prompt de origen invierte, participa, respalda ni ha aprobado el proyecto.

## Secciones

| Ruta | Contenido |
|---|---|
| `#/` | Tesis, portafolio, motor Pay Mex, arquitectura de agentes, marcos de referencia y el componente `venture-n4` |
| `#/dashboard` | 100 startups, etapa, clientes, MRR, ARR, crecimiento, runway, distribución por etapa y vertical, alertas; tabla ordenable |
| `#/directorio` | Tarjetas y tabla con búsqueda y filtros por vertical, cliente objetivo, etapa y modelo de ingresos |
| `#/startup/<slug>` | Ficha (problema, solución, ICP, propuesta de valor, producto, pricing, canales, competencia, riesgos), métricas, simulador de hitos, Founder Journey vertical de 20 hitos y agentes |
| `#/paymex` | Calculadora MXN/USD/CNY, forward teórico, prima, exposición, VaR, reserva, conciliación, histograma y propuesta de cobertura (solo a aprobación) |
| `#/agentes` | Agent Lab: inventario completo, corridas en sandbox, trazas, evaluación, memoria versionada y propuestas a aprobación |
| `#/comportamiento` | 200 experimentos A/B éticos simulados con hipótesis, población, métrica, control, consentimiento, suspensión y límites |
| `#/inversores` | Investor room: tesis, pitch por startup, uso de fondos, riesgos e impresión |
| `#/auditoria` | Aprobaciones y bitácora append-only encadenada con SHA-256, verificación de integridad y exportación |
| `#/exportar` | CSV de startups, CSV de 2,000 hitos, JSON completo |

## Arquitectura

Sitio estático sin dependencias ni paso de compilación (ES modules nativos), compatible con CSP `script-src 'self'`.

```
index.html              Shell, navegación y logos PAYMEX BTC
css/app.css             Sistema visual (tokens, componentes, impresión, móvil)
assets/brand/           Logotipo y símbolo PAYMEX BTC (negro/blanco, favicon)
js/app.js               Enrutador por hash
js/data/startups.js     100 fichas extraídas del prompt maestro (scripts/extract-startups.mjs)
js/domain/              Lógica pura y probada
  meta.js               Metadatos de simulación (simulated, generated_at, assumptions, source_type, confidence)
  journey.js            Plantilla de 20 hitos y construcción por startup
  finance.js            Cuentas por objetivo de ARR, instantáneas coherentes, alertas, proyección
  fx.js                 Motor Pay Mex (forward, MBG, Monte Carlo, VaR, prima, conciliación, Kelly)
  agents.js             Agentes Pay Mex compartidos, agentes propios, corrida recursiva, filtro de inyección
  experiments.js        Experimentos éticos y p-valor de dos proporciones
  audit.js              Bitácora append-only con hash encadenado
  export.js             CSV (con protección contra fórmulas) y JSON
  portfolio.js          Ensamble de las 100 fichas y agregados
js/ui/                  Vistas (render con escape obligatorio de valores)
n4/venture-n4.js        Componente compartido venture-n4 (copia idéntica de la fuente canónica)
```

Los adaptadores externos (precios spot reales, contrapartes, CRM, facturación) se presentan como **simulados**. Para conectar un servicio real: crear un adaptador en `js/domain/` con la misma forma de entrada y salida, mover las credenciales a un backend (nunca al navegador), agregar límites y pruebas, y exigir aprobación humana antes de cualquier acción de alto impacto.

## Ejecutar localmente

```bash
npm start            # sirve en http://localhost:8080 (python3 -m http.server)
```

Cualquier servidor estático sirve: los módulos ES no cargan desde `file://`.

## Variables de entorno

Ninguna. La aplicación no usa secretos ni llaves de API.

## Modelo de datos

Entidades: `Startup`, `FounderJourneyMilestone`, `Product` y `CustomerSegment` (en `profile`), `PricingPlan` (`price`, `priceBand`), `Agent`, `AgentRun`, `SemanticMemoryVersion`, `Experiment`, `MetricSnapshot` (`snapshot`), `FXExposure` y `FXScenario` (`runScenario`), `HedgeProposal` y `Approval` (localStorage), `AuditEvent`, `InvestorUpdate` (`pitch`) y `RiskRegister` (`profile.risks`, `alerts`).

Reglas:

- Todo dato simulado lleva `simulated`, `generated_at`, `assumptions`, `source_type` y `confidence`.
- `MRR = clientes × precio`; `ARR = MRR × 12` (no es efectivo cobrado).
- Cuentas para un objetivo de ARR = `ceil(objetivo / (precio × 12))`, verificado contra las 100 fichas del documento.
- El fundraising es un objetivo hipotético con uso de fondos; nunca se suma a ingresos.
- La etapa actual y las métricas se generan de forma determinista por nombre (misma semilla, misma demo).
- Datos introducidos por usuarios (aprobaciones, bitácora, memoria aprobada) se guardan solo en el navegador.

## Pruebas

```bash
npm test             # 16 pruebas de dominio + 12 del componente venture-n4
npm run test:e2e     # recorre todas las rutas en Chromium (escritorio y móvil) y el flujo agente → aprobación → bitácora
```

## Despliegue

Vercel como sitio estático (`vercel.json` define CSP y cabeceras de seguridad). Proyecto: `100-star-up-de-pay-mex`.

## Limitaciones

- Cotizaciones, tasas y volatilidad son datos de prueba. El riesgo cambiario es sistémico: la Ley de los Grandes Números no lo diversifica entre importadores del mismo par.
- Los agentes son simulaciones deterministas locales, no modelos de lenguaje conectados.
- La bitácora es append-only en la interfaz y detecta alteraciones, pero vive en `localStorage`: no sustituye un registro de auditoría en servidor.
- Las fichas del documento comparten plantilla (cliente, agentes, riesgos y pitch); varían nombre, vertical, idea, precio y ronda.

## Decisiones pendientes para revisión humana

1. Fuentes verificadas de spot y tasas, y su proveedor autorizado.
2. Marco regulatorio y licencias para cualquier cobertura, custodia o cambio de divisas (México y China); AML/KYC.
3. Materiales verificables de las personas y la organización indicadas como referentes antes de integrar cualquier aportación.
4. Validación de precios y disposición a pagar por vertical con entrevistas reales.
5. Responsables humanos con nombre para cada agente y política de escalamiento.
6. Backend de auditoría inmutable y autenticación para aprobaciones reales.
7. Entrada propia en la fuente canónica de `venture-n4` para este sitio (hoy usa la venture 15, Pay Mex VC).
8. Imagen de referencia del Founder Journey: no venía adjunta; la línea vertical sigue la estructura descrita y puede ajustarse.

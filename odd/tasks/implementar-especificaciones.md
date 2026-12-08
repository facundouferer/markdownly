# Implementar especificaciones de Markdownly

Objetivo: implementar todas las características pendientes o parciales de `docs/especificaciones.md`.
Rama: `feat/especificaciones` · Entrega: ask-on-risk · Tests: `npm test` (vitest) y `cargo test` (src-tauri).

## Specs

S1. La fuente de verdad es `docs/especificaciones.md` (IDs R, E, N, W, X, A y S, más las exclusiones X1-X3 y las decisiones D1-D3). Cada ítem ⬜ o 🟡 debe quedar ✅, y sus criterios de aceptación tienen que cumplirse.
S2. Exclusiones vigentes, en palabras del usuario: "No quiero enlaces entre notas." · "No quiero vistas de lado a lado." · "No quiero que haya colores o elementos que no sean propios del código markdown."

## Tasks

| ID | Specs | Alcance | Ruta | Estado | Commit |
|:--|:--|:--|:--|:--|:--|
| T1 | N2, N4, N8, N9, R5, E6, X-2, S3 (Rust) | Comandos Rust: operaciones de archivos, papelera, búsqueda, assets, imágenes, render HTML, rutas pendientes, single-instance, asociaciones | delegado (paralelo: superficie `src-tauri/**` disjunta del frontend) | hecho | 7397b6d |
| T2 | E5, E7, E8, E9, E10, R4, R6, R8, S3 | Núcleo de edición en frontend: atajos, pares, historial, ortografía, serialización estable, Mermaid neutro, matemáticas, solo lectura | inline | hecho | 5bde2f8, f31c272 |
| T3 | N2, N3, N4, N5, N6, N7, N8, N9 | Navegación: menú del árbol, buscador, búsqueda en carpeta, apertura rápida, esquema, recientes, abrir desde el SO, recarga por cambios externos | inline | hecho | 139ba68, 81329cc |
| T4 | R5, E6 | Imágenes relativas y pegado de imágenes en frontend | inline | hecho | f31c272, 81329cc |
| T5 | W1-W4, A2, X-1-X-3 | Contador, modo foco, ancho de línea, autoguardado, zoom, exportación | inline | hecho | dc2eca8, 81329cc |
| T6 | S1, S4 | Verificación: CI y rendimiento | inline | parcial: S1 y S4 sin verificar en entorno real | — |

## Log

L1 (2026-12-07): "ahora quiero que implementes todas las especificaciones."
L2: Decisión: git inicializado (la carpeta no era un repositorio). Commit base `c069d15` en `main`; el trabajo va en `feat/especificaciones`.
L3: T1 delegado (paralelo, superficie src-tauri/** disjunta). Spot check del padre: cargo test 30/30 y clippy limpio. Se ajustó sanitize_file_name para aceptar letras Unicode (año.png), primero en RED y luego en GREEN.
L4: Hallazgos: Milkdown conserva el estilo original (marcadores de listas y énfasis), así que E10 se cumple sin opciones extra. El HTML crudo queda como texto inerte (test S3). La extensión LaTeX escapa `$`: se resuelve con protectCurrency/restoreCurrency usando la regla de pandoc.
L5: Rendimiento (S4, en happy-dom, no en la app): auxiliares con 1 MB, protect 24 ms, outline 15 ms y stats 35 ms. Diseño con 100 KB: montaje 3130 ms y serialización 328 ms. Happy-dom se queda sin memoria con 1 MB en Diseño. Mitigación: la detección de cambios usa doc.eq en lugar de serializar. Falta medir en la app real.
L6: Verificación: npm test 13 archivos / 71 tests OK; tsc OK; tauri build (macOS .app) OK; la app arranca sin errores. Sin verificar: interfaz visual (no se pueden tomar capturas), workflow de CI en GitHub (no hay remoto), asociaciones de archivo, single-instance y apertura desde Finder.
L7: Verificador independiente (riesgo ítem 1: efectos irreversibles sobre archivos del usuario). Bloqueantes: B1, `$` corrompido dentro de código citado o indentado al guardar desde Diseño; B2, `save()` podía pisar contenido externo más nuevo; B3, lo tecleado durante el guardado quedaba marcado como guardado. También 14 hallazgos menores (M1-M14).
L8: Tanda de corrección `9f91869`: B1-B3, M1, M2, M3, M5, M6, M8, M9, M10, M11, M12 y M14. Cada uno tiene test de regresión observado en RED y luego en GREEN, salvo B3, M8 y M9, que viven en el controlador sin harness de tests. Pendientes como seguimiento: M4 (rename no atómico frente a carreras), M7 (enlace simbólico a carpeta rechazado como falso positivo) y M13 (Cmd+Q sin verificar en la app). npm test 83 OK · cargo test 33 OK · clippy OK · .app OK.
L9: Revisión acotada del verificador: B2 corregido, B3 corregido; B1 sin corrupción de código (cita, indentado, prosa `$HOME` idénticos). Comportamiento conocido aceptado: un `\$5` escrito a mano se guarda como `$5` (equivalente con la regla de pandoc, no forma fórmula); solo pasa si el documento se modificó en Diseño. Scratch del verificador eliminado.
L10 (2026-12-07): Usuario: "quiero que cambiemos el nombre de la aplicación a Markdownly y que no diga que lo hace ecom. Cambia toda referencia a eso incluso el repositorio." Renombrado a Markdownly (identifier io.markdownly.desktop), crédito de barra de estado: "© 2026 Markdownly. Todos los derechos reservados.", carpeta del repo renombrada a markdownly.
L11 (2026-12-08): Usuario: "agrega que la app ea software libre y todo lo que wllo conlleva para que cuakquiera pieda seguir mejorandola". Licencia elegida: GPL-3.0 (publicada como GPL-3.0-or-later). LICENSE, metadatos (package.json, Cargo.toml, tauri.conf.json), barra de estado, README y CONTRIBUTING actualizados.

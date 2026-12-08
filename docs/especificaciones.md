# Especificaciones de Markdownly

Markdownly es un lector y editor de archivos Markdown de escritorio (macOS, Windows, Linux).
Esta especificación reúne las mejores características de las herramientas relevadas en
[herramientas-markdown.md](herramientas-markdown.md), dejando afuera lo que no encaja con el producto.

**Leyenda**
- Prioridad: **P1** = esencial, **P2** = siguiente versión, **P3** = más adelante.
- Estado: ✅ hecho · 🟡 parcial · ⬜ pendiente.
- Origen: la herramienta de la que se toma la idea.

## 1. Principios y exclusiones

Fuera de alcance, por pedido explícito:

| ID | Exclusión (pedido original) | Qué significa en la práctica |
|:--|:--|:--|
| X1 | "No quiero enlaces entre notas." | Sin `[[wikilinks]]`, sin backlinks, sin vista de grafo, sin "notas relacionadas". Los enlaces markdown estándar sí se permiten (ver D1). |
| X2 | "No quiero vistas de lado a lado." | Nunca editor y vista previa en paralelo. Se ve un solo documento en un solo modo a la vez. |
| X3 | "No quiero que haya colores o elementos que no sean propios del código markdown." | El documento se muestra solo con lo que la sintaxis Markdown expresa. Sin encabezados de colores, resaltados, insignias, íconos decorativos ni sintaxis inventada (`==resaltado==`, `#etiquetas`, `:::bloques`). |

Principios que se derivan:

- **P-1. Un documento, un modo.** Diseño (renderizado y editable) por defecto; Código (markdown crudo) con un botón.
- **P-2. El archivo es del usuario.** Markdown estándar en disco, sin metadatos ocultos ni carpetas propias. Lo que se abre sin modificar nunca se reescribe.
- **P-3. Tipografía, no decoración.** Los elementos se distinguen por tamaño, peso, sangría y fuente monoespaciada. El color del documento se limita al texto, al fondo y a los enlaces del tema elegido.
- **P-4. Local y seguro.** Sin cuentas ni nube. El HTML crudo dentro del markdown no se ejecuta.

> **Cómo se aplica X3** (confirmado, ver D2 y D3):
> - Las alertas de GitHub (`> [!NOTE]`) se muestran como una cita común, sin color, y se conservan al guardar.
> - Los diagramas Mermaid se dibujan porque son un bloque de código estándar (` ```mermaid `), con los colores neutros del tema.
> - Los temas de la app (Claro, Oscuro, Nord, Sepia) cambian la interfaz y la paleta base, no agregan colores a elementos del markdown.

## 2. Lectura y renderizado

| ID | Característica | Origen | Prioridad | Estado |
|:--|:--|:--|:--|:--|
| R1 | Markdown estándar (CommonMark): encabezados, énfasis, listas, citas, código en línea y en bloque, enlaces, imágenes, separadores | Todas | P1 | ✅ |
| R2 | Extensiones GFM: tablas con alineación, listas de tareas, tachado, autoenlaces, notas al pie | Typora, Markpad, VS Code | P1 | ✅ |
| R3 | Resaltado de sintaxis en bloques de código según el lenguaje | Typora, VS Code | P1 | ✅ |
| R4 | Diagramas Mermaid en bloques ` ```mermaid ` (ver supuestos) | Typora, Markpad | P1 | ✅ |
| R5 | Imágenes con ruta relativa al archivo (`![](img/foto.png)`) | Todas | P1 | ✅ |
| R6 | Fórmulas matemáticas `$...$` y `$$...$$` (KaTeX), sin escapar `$` en texto común | Typora, MarkText, Markpad | P2 | ✅ |
| R7 | Front matter YAML oculto en Diseño, visible en Código y conservado intacto | Typora, Obsidian | P1 | ✅ |
| R8 | Modo lectura (solo lectura) que bloquea la edición accidental | Markpad, visores de macOS | P2 | ✅ |

**Criterios de aceptación**
- R5: una imagen relativa se ve en Diseño y la ruta en disco no cambia al guardar.
- R6: `Precio $ 45.000` se guarda tal cual; `$x^2$` se dibuja como fórmula.
- R8: en modo lectura, escribir no modifica el documento y el botón Guardar queda deshabilitado.

## 3. Edición

| ID | Característica | Origen | Prioridad | Estado |
|:--|:--|:--|:--|:--|
| E1 | Edición WYSIWYG en Diseño: la sintaxis se oculta y se edita el resultado | Typora, MarkText | P1 | ✅ |
| E2 | Modo Código con el markdown crudo, alternable con botón y Ctrl/Cmd+E | Typora (modo fuente) | P1 | ✅ |
| E3 | Insertar bloques escribiendo `/` (título, lista, tabla, código, cita) | Notion, Milkdown | P1 | ✅ |
| E4 | Edición de tablas: agregar y quitar filas o columnas, cambiar alineación | Typora | P1 | ✅ |
| E5 | Atajos de formato: Ctrl/Cmd+B negrita, +I cursiva, +K enlace, +1..6 títulos | Typora, iA Writer | P1 | ✅ |
| E6 | Pegar o arrastrar una imagen: se copia a `./assets/` y se inserta el enlace relativo | Typora, Obsidian | P2 | ✅ |
| E7 | Continuación automática de listas y cierre de pares (`**`, `` ` ``, `()`) | VS Code, Typora | P1 | ✅ |
| E8 | Deshacer y rehacer con historial independiente por archivo | Todas | P1 | ✅ |
| E9 | Corrector ortográfico del sistema en español | iA Writer, Obsidian | P2 | ✅ |
| E10 | Formato estable al guardar desde Diseño (mismo estilo de listas, tablas y escapes) | Typora | P1 | ✅ |

**Criterios de aceptación**
- E6: la imagen pegada queda en `assets/` junto al `.md` y el enlace es relativo.
- E10: abrir, editar una palabra y guardar no cambia otras líneas más allá del reformateo documentado (las tablas se alinean).

## 4. Archivos y navegación

| ID | Característica | Origen | Prioridad | Estado |
|:--|:--|:--|:--|:--|
| N1 | Árbol de la carpeta abierta, solo con archivos markdown | Obsidian, VS Code | P1 | ✅ |
| N2 | Crear, renombrar, mover y borrar (a la papelera) archivos y carpetas desde el árbol | Obsidian, VS Code | P1 | ✅ |
| N3 | Buscar y reemplazar en el archivo (Ctrl/Cmd+F) | Todas | P1 | ✅ |
| N4 | Buscar texto en toda la carpeta (Ctrl/Cmd+Shift+F) con lista de resultados | Obsidian, VS Code | P2 | ✅ |
| N5 | Apertura rápida de archivos por nombre (Ctrl/Cmd+P), con búsqueda difusa | VS Code, Obsidian, Typora | P2 | ✅ |
| N6 | Esquema del documento (índice de títulos) que alterna con el árbol en la barra lateral; clic para saltar | Typora, markdown colorize | P1 | ✅ |
| N7 | Archivos recientes y reapertura de la última carpeta al iniciar | Typora, VS Code | P2 | ✅ |
| N8 | Abrir `.md` con doble clic desde el sistema y arrastrando a la ventana | Todas las de escritorio | P1 | ✅ |
| N9 | Detectar cambios externos al archivo: recargar si no hay cambios locales, preguntar si los hay | VS Code, Typora | P1 | ✅ |
| N10 | Aviso de cambios sin guardar al cambiar de archivo o cerrar | Todas | P1 | ✅ |
| N11 | Ctrl/Cmd+clic en un enlace markdown estándar a otro `.md` (`[texto](otro.md)`) abre ese archivo; a un ancla (`#titulo`) salta al título | VS Code, Typora | P1 | ✅ |

**Criterios de aceptación**
- N6: el esquema no se muestra al lado del documento como una segunda vista (X2): reemplaza al árbol en la misma barra lateral.
- N9: si otro programa modifica el archivo abierto y no hay cambios locales, se recarga en menos de 2 segundos.

## 5. Escritura y foco

| ID | Característica | Origen | Prioridad | Estado |
|:--|:--|:--|:--|:--|
| W1 | Contador de palabras, caracteres y tiempo de lectura en la barra de estado | iA Writer, Typora | P2 | ✅ |
| W2 | Modo sin distracciones: pantalla completa, oculta barra lateral y barra de herramientas | iA Writer, Typora | P2 | ✅ |
| W3 | Ancho de línea cómodo y configurable (por defecto ~80 caracteres) | iA Writer | P2 | ✅ |
| W4 | Autoguardado opcional (desactivado por defecto) | Obsidian | P3 | ✅ |

## 6. Exportación

| ID | Característica | Origen | Prioridad | Estado |
|:--|:--|:--|:--|:--|
| X-1 | Imprimir o exportar a PDF con el render del documento | Typora, Zettlr | P2 | ✅ |
| X-2 | Exportar a HTML autónomo | Typora, Zettlr | P2 | ✅ |
| X-3 | Copiar la selección como HTML o texto con formato | Typora | P3 | ✅ |

**Criterio de aceptación**
- La exportación respeta X3: tipografía neutra, sin colores agregados.

## 7. Apariencia

| ID | Característica | Origen | Prioridad | Estado |
|:--|:--|:--|:--|:--|
| A1 | Selector de tema: Sistema, Claro, Oscuro, Nord, Sepia; la elección se recuerda | Typora, Obsidian | P1 | ✅ |
| A2 | Tamaño de fuente y zoom (Ctrl/Cmd + / −) | Todas | P2 | ✅ |
| A3 | Barra de herramientas solo con íconos y tooltips | — | P1 | ✅ |
| A4 | Barra de estado: "Markdownly es software libre · Licencia GPL-3.0 · © 2026 los autores de Markdownly" | — | P1 | ✅ |

## 8. Plataforma, rendimiento y seguridad

| ID | Característica | Prioridad | Estado |
|:--|:--|:--|:--|
| S1 | Instaladores para macOS (Apple Silicon e Intel), Windows y Linux desde CI | P1 | 🟡 (workflow sin probar) |
| S2 | Guardado atómico: un corte durante el guardado nunca deja el archivo truncado | P1 | ✅ |
| S3 | El HTML crudo del markdown no se ejecuta ni carga recursos | P1 | ✅ |
| S4 | Abrir un archivo de 1 MB en menos de 1 segundo; arranque en menos de 2 segundos | P2 | 🟡 (medido fuera de la app; falta medir en la app) |
| S5 | Funciona sin conexión a internet | P1 | ✅ |

## 9. Decisiones tomadas

- **D1 (2026-12-07). Enlaces a otros `.md`:** se mantiene la navegación con Ctrl/Cmd+clic (N11). No contradice X1, porque usa enlaces markdown estándar escritos por el usuario: no hay `[[wikilinks]]`, backlinks, grafo ni índice automático de enlaces.
- **D2 (2026-12-07). Alertas de GitHub** (`> [!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]`, `[!CAUTION]`): se muestran como una cita común, sin color ni ícono, y su sintaxis se conserva intacta al guardar.
- **D3 (2026-12-07). Diagramas Mermaid:** se dibujan dentro de los bloques ` ```mermaid ` con los colores neutros del tema activo, porque son un bloque de código markdown estándar.

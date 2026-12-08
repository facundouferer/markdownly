<p align="center">
  <img src="docs/capturas/icono.png" alt="Markdownly" width="112" />
</p>

<h1 align="center">Markdownly</h1>

<p align="center">
  <strong>Leé y editá Markdown tal como se va a ver.</strong><br />
  Editor de escritorio para macOS, Windows y Linux, rápido y liviano, hecho con Rust.
</p>

<p align="center">
  <a href="https://github.com/facundouferer/markdownly/releases/latest"><strong>⬇ Descargar la última versión</strong></a>
  ·
  <a href="#software-libre"><strong>Software libre (GPL-3.0)</strong></a>
  ·
  <a href="CONTRIBUTING.md"><strong>Contribuir</strong></a>
</p>

![Markdownly en modo Diseño: el documento con tablas y tareas, y el panel de archivos de la carpeta](docs/capturas/01-diseno.png)

## ¿Qué es Markdownly?

Markdownly abre tus archivos `.md` y los muestra **formateados**: títulos, tablas, listas de tareas, código, diagramas y fórmulas. Y lo mejor: **podés escribir directamente sobre esa vista**, como en un procesador de texto, sin pelearte con asteriscos ni numerales.

Cuando necesitás el texto crudo, un botón (o <kbd>Ctrl/Cmd</kbd>+<kbd>E</kbd>) te lleva al **modo Código**. Nunca hay dos paneles lado a lado: siempre ves una sola cosa, a pantalla completa.

Tus archivos siguen siendo Markdown común: no hay formatos propios, cuentas ni nube. Lo que guardás se puede abrir con cualquier otro editor.

Y Markdownly es **software libre**: el código es de todos, y cualquiera puede usarlo, estudiarlo, mejorarlo y compartirlo.

## Lo que podés hacer

### Escribir sobre el documento formateado

Tablas, tareas con casillas, citas, notas al pie e imágenes se ven y se editan en el lugar. Escribí `/` para insertar un bloque (tabla, código, imagen, cita…). Pegá o arrastrá una imagen y Markdownly la copia a una carpeta `assets/` junto al documento.

### Diagramas, fórmulas y código

Los bloques **Mermaid** se dibujan como diagramas, las fórmulas `$…$` y `$$…$$` se muestran con **KaTeX** y el código tiene resaltado de sintaxis. Los montos como `$ 45.000` se respetan: no se confunden con fórmulas.

![Diagrama Mermaid, fórmula matemática y código resaltado en el tema Oscuro](docs/capturas/02-diagramas.png)

### Modo Código cuando lo necesitás

El markdown crudo, con números de línea, resaltado y buscar y reemplazar. Los atajos de formato (negrita, cursiva, títulos, enlaces) funcionan en los dos modos.

![El mismo documento en modo Código con el tema Nord](docs/capturas/03-codigo.png)

### Trabajar con carpetas enteras

Abrí una carpeta y tenés el árbol de archivos (crear, renombrar, mover y enviar a la papelera con clic derecho), el **esquema** de títulos del documento para saltar de sección y la **búsqueda** de texto en toda la carpeta. Con <kbd>Ctrl/Cmd</kbd>+<kbd>P</kbd> abrís cualquier archivo escribiendo parte de su nombre. El panel lateral se oculta con un clic cuando querés más espacio.

### Exportar a PDF y HTML

Generá un **PDF A4** con texto seleccionable, imprimí o exportá un **HTML** autónomo con los diagramas y las fórmulas incluidos. Los márgenes se configuran en Preferencias (por defecto, los de un A4 clásico: 2,5 cm arriba y abajo y 3 cm a los costados).

![Panel de esquema del documento y Preferencias con los márgenes de PDF, en el tema Sepia](docs/capturas/04-esquema.png)

### A tu gusto

- Cinco temas: **Sistema, Claro, Oscuro, Nord y Sepia**.
- Ancho de línea y tamaño de letra configurables.
- Modo lectura (sin edición accidental) y modo sin distracciones a pantalla completa.
- Autoguardado opcional.

### Cuida tus archivos

- Guarda de forma segura: nunca deja un archivo a medio escribir.
- Si otro programa modifica el archivo, Markdownly lo recarga; y si tenés cambios sin guardar, te pregunta antes de pisar nada.
- Un archivo que abriste y no tocaste nunca se reescribe.
- Al borrar, los archivos van a la papelera del sistema.

## Descargar e instalar

Descargá el instalador desde la [última versión](https://github.com/facundouferer/markdownly/releases/latest):

| Sistema | Archivo |
|---|---|
| macOS (Intel y Apple Silicon) | `Markdownly_x.y.z_universal.dmg` |
| Windows 10/11 (64 bits) | `Markdownly_x.y.z_x64-setup.exe` |

Los instaladores no están firmados con un certificado pago, así que el sistema avisa la primera vez. Es esperable: el código es abierto y podés compilarlo vos mismo.

**macOS** — si aparece *"No se abrió Markdownly: Apple no pudo verificar…"*:

1. Arrastrá **Markdownly** a **Aplicaciones** e intentá abrirla una vez; en el aviso elegí **Listo**.
2. Andá a **Ajustes del Sistema → Privacidad y seguridad**, bajá hasta el final y tocá **Abrir igualmente**.
3. Confirmá con tu contraseña. A partir de ahí abre normalmente.

O, desde la Terminal:

```sh
xattr -dr com.apple.quarantine /Applications/Markdownly.app
```

**Windows** — si aparece *"Windows protegió tu PC"* (SmartScreen), elegí **Más información** → **Ejecutar de todas formas**. Si falta WebView2, el instalador lo descarga.

Para Linux, compilá desde el código (ver más abajo).

## Atajos de teclado

| Atajo | Acción |
|---|---|
| <kbd>Ctrl/Cmd</kbd>+<kbd>S</kbd> | Guardar |
| <kbd>Ctrl/Cmd</kbd>+<kbd>O</kbd> / <kbd>Ctrl/Cmd</kbd>+<kbd>Shift</kbd>+<kbd>O</kbd> | Abrir archivo / carpeta |
| <kbd>Ctrl/Cmd</kbd>+<kbd>P</kbd> | Apertura rápida |
| <kbd>Ctrl/Cmd</kbd>+<kbd>N</kbd> | Nuevo archivo |
| <kbd>Ctrl/Cmd</kbd>+<kbd>E</kbd> | Alternar Diseño / Código |
| <kbd>Ctrl/Cmd</kbd>+<kbd>F</kbd> | Buscar y reemplazar en el archivo |
| <kbd>Ctrl/Cmd</kbd>+<kbd>Shift</kbd>+<kbd>F</kbd> | Buscar en la carpeta |
| <kbd>Ctrl/Cmd</kbd>+<kbd>B</kbd> / <kbd>I</kbd> / <kbd>K</kbd> | Negrita / cursiva / enlace |
| <kbd>Ctrl/Cmd</kbd>+<kbd>1</kbd>…<kbd>6</kbd> | Título de nivel 1…6 |
| <kbd>Ctrl/Cmd</kbd>+<kbd>+</kbd> / <kbd>−</kbd> / <kbd>0</kbd> | Tamaño de letra |
| <kbd>Ctrl/Cmd</kbd>+<kbd>Shift</kbd>+<kbd>P</kbd> | Imprimir |
| <kbd>Ctrl/Cmd</kbd>+<kbd>Shift</kbd>+<kbd>C</kbd> | Copiar como HTML |
| <kbd>Ctrl/Cmd</kbd>+<kbd>\\</kbd> | Mostrar/ocultar panel lateral |
| <kbd>F11</kbd> (<kbd>Esc</kbd> para salir) | Modo sin distracciones |
| <kbd>Ctrl/Cmd</kbd>+clic en un enlace | Abrir el `.md` enlazado |

## Para desarrolladores

Markdownly usa **Tauri v2**: el núcleo en **Rust** maneja los archivos (guardado atómico, papelera), la búsqueda, las imágenes, la exportación y la apertura desde el sistema; la interfaz es **TypeScript** con [Milkdown Crepe](https://milkdown.dev) para el modo Diseño y [CodeMirror](https://codemirror.net) para el modo Código.

### Requisitos

- Node.js 20+
- Rust estable (`rustup`)
- Linux: `libwebkit2gtk-4.1-dev libappindicator3-dev librsvg2-dev patchelf`
- Windows: WebView2 (viene con Windows 10/11) y Build Tools de Visual Studio

### Desarrollo

```sh
npm install
npm run tauri dev
npm test                    # tests del frontend
cd src-tauri && cargo test  # tests de Rust
```

### Compilar

```sh
npm run tauri build
```

Genera el instalador de la plataforma actual en `src-tauri/target/release/bundle/`.

Desde una Mac también se puede generar el instalador de Windows (`.exe`) con [cargo-xwin](https://github.com/rust-cross/cargo-xwin):

```sh
brew install nsis llvm
rustup target add x86_64-pc-windows-msvc
cargo install --locked cargo-xwin
npm run tauri build -- --runner cargo-xwin --target x86_64-pc-windows-msvc
```

La especificación completa de funciones está en [docs/especificaciones.md](docs/especificaciones.md).

## Software libre

Markdownly es **software libre**, publicado bajo la [Licencia Pública General de GNU, versión 3 o posterior (GPL-3.0-or-later)](LICENSE). Eso te garantiza cuatro libertades:

0. **Usar** el programa para lo que quieras, sin pagar y sin pedir permiso: en tu casa, en la escuela o en tu empresa.
1. **Estudiar** cómo funciona y adaptarlo a tus necesidades: todo el código fuente está en este repositorio.
2. **Compartir** copias con quien quieras, gratis o cobrando la distribución.
3. **Mejorarlo** y publicar tus versiones modificadas para que todos se beneficien.

A cambio, la licencia pide una sola cosa: **que esas libertades se mantengan**. Si distribuís Markdownly o una versión modificada, tenés que:

- entregar también el código fuente (o indicar dónde conseguirlo);
- publicarla con esta misma licencia, GPL-3.0 o posterior;
- conservar los avisos de copyright y de licencia, e indicar qué cambiaste.

Así, cada mejora que alguien haga vuelve a la comunidad, y nadie puede tomar el código para cerrarlo. Usar la app o modificarla para vos mismo, sin distribuirla, no te obliga a nada.

Markdownly se ofrece **sin ninguna garantía**, en la medida que lo permita la ley. Los detalles completos están en el archivo [LICENSE](LICENSE).

Las bibliotecas que usa (Tauri, Milkdown, CodeMirror, Mermaid, KaTeX, entre otras) tienen sus propias licencias libres (MIT, Apache-2.0, BSD, MPL-2.0), todas compatibles con la GPL-3.0.

## Contribuir

¡Toda ayuda suma! Podés:

- **Reportar un error o proponer una idea** en [Issues](https://github.com/facundouferer/markdownly/issues).
- **Mejorar el código o la documentación** con un pull request.
- **Probar la app en tu sistema**, sobre todo en Windows y Linux, y contar cómo te fue.
- **Compartirla** con quien la pueda aprovechar.

La guía para empezar está en [CONTRIBUTING.md](CONTRIBUTING.md).

## Licencia

Copyright © 2026 los autores de Markdownly.

Este programa es software libre: podés redistribuirlo y/o modificarlo bajo los términos de la Licencia Pública General de GNU publicada por la Free Software Foundation, ya sea la versión 3 de la Licencia o (a tu elección) cualquier versión posterior. Este programa se distribuye con la esperanza de que sea útil, pero **SIN NINGUNA GARANTÍA**; ni siquiera la garantía implícita de COMERCIABILIDAD o APTITUD PARA UN PROPÓSITO PARTICULAR. Consultá la [Licencia Pública General de GNU](LICENSE) para más detalles.

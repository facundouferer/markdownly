# Markdownly

Visor y editor de Markdown de escritorio (macOS, Windows, Linux), hecho con Rust + Tauri v2.

- **Modo Diseño** (por defecto): el documento renderizado y editable (WYSIWYG, Milkdown Crepe): tablas, tareas, código resaltado, Mermaid, fórmulas `$…$`/`$$…$$`, notas al pie e imágenes relativas. Escribí `/` para insertar bloques.
- **Modo Código**: el markdown crudo (CodeMirror). Botón `</>` / 👁 o Ctrl/Cmd+E. Nunca hay vistas lado a lado.
- **Barra lateral** con tres pestañas: Archivos (crear, renombrar, mover y enviar a la papelera con clic derecho), Esquema (títulos del documento) y Buscar (texto en toda la carpeta). Sin carpeta abierta muestra los recientes.
- Buscar y reemplazar, apertura rápida difusa, modo lectura, modo sin distracciones, ancho de línea y tamaño de letra configurables, autoguardado opcional.
- Pegar o arrastrar imágenes las copia a `assets/` junto al documento.
- Exportar a PDF (A4) y a HTML autónomo, imprimir y copiar como HTML. Los márgenes de impresión y PDF se configuran en Preferencias (por defecto, A4 clásico: 2,5 cm arriba y abajo, 3 cm a los costados).
- Abre `.md` con doble clic desde el sistema o arrastrándolos a la ventana; recarga el archivo si otro programa lo cambia.
- Un archivo abierto y no modificado nunca se reescribe; los montos como `$ 45.000` se conservan tal cual.
- Temas: Sistema, Claro, Oscuro, Nord y Sepia. El documento solo usa tipografía: sin colores ajenos al markdown.
- Rust (Tauri) maneja archivos (guardado atómico, papelera), búsqueda, imágenes, render HTML para exportar y apertura desde el sistema.

Especificación completa: [docs/especificaciones.md](docs/especificaciones.md).

## Atajos

| Atajo | Acción |
|---|---|
| Ctrl/Cmd+S | Guardar |
| Ctrl/Cmd+O / Ctrl/Cmd+Shift+O | Abrir archivo / carpeta |
| Ctrl/Cmd+P | Apertura rápida |
| Ctrl/Cmd+N | Nuevo archivo |
| Ctrl/Cmd+E | Alternar Diseño / Código |
| Ctrl/Cmd+F | Buscar y reemplazar en el archivo |
| Ctrl/Cmd+Shift+F | Buscar en la carpeta |
| Ctrl/Cmd+B / I / K | Negrita / cursiva / enlace |
| Ctrl/Cmd+1…6 | Título de nivel 1…6 |
| Ctrl/Cmd+ + / − / 0 | Tamaño de letra |
| Ctrl/Cmd+Shift+P | Imprimir |
| Ctrl/Cmd+Shift+C | Copiar como HTML |
| Ctrl/Cmd+\ | Mostrar/ocultar panel lateral |
| F11 (Esc para salir) | Modo sin distracciones |
| Ctrl/Cmd+clic en un enlace | Abrir el `.md` enlazado |

## Requisitos

- Node.js 20+
- Rust estable (`rustup`)
- Linux: `libwebkit2gtk-4.1-dev libappindicator3-dev librsvg2-dev patchelf`
- Windows: WebView2 (viene con Windows 10/11) y Build Tools de Visual Studio

## Desarrollo

```sh
npm install
npm run tauri dev
npm test                    # tests del frontend
cd src-tauri && cargo test  # tests de Rust
```

## Compilar

```sh
npm run tauri build
```

Genera el instalador de la plataforma actual en `src-tauri/target/release/bundle/`
(`.app`/`.dmg` en macOS, `.msi`/`.exe` en Windows, `.deb`/`.AppImage`/`.rpm` en Linux).

Tauri no compila de forma cruzada en la práctica: para obtener las tres plataformas
usá el workflow `.github/workflows/build.yml` (se dispara con un tag `v*` o manualmente)
y crea un release borrador con todos los instaladores.

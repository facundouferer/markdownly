# Cómo contribuir a Markdownly

¡Gracias por querer mejorar Markdownly! Es software libre bajo la licencia [GPL-3.0-or-later](LICENSE), así que cualquiera puede sumarse.

## Antes de empezar

- **Errores:** abrí un [issue](https://github.com/facundouferer/markdownly/issues) contando qué hiciste, qué esperabas y qué pasó. Sumá tu sistema operativo y la versión de Markdownly, y si podés, una captura o un archivo `.md` de ejemplo.
- **Ideas nuevas:** abrí un issue antes de programar, así lo charlamos y nadie trabaja de más.
- **Cambios chicos** (erratas, documentación, arreglos obvios): mandá el pull request directamente.

## Preparar el entorno

Necesitás Node.js 20+ y Rust estable (`rustup`). En Linux, además: `libwebkit2gtk-4.1-dev libappindicator3-dev librsvg2-dev patchelf`.

```sh
git clone https://github.com/<tu-usuario>/markdownly.git
cd markdownly
npm install
npm run tauri dev
```

## Cómo está organizado

| Carpeta | Qué hay |
|---|---|
| `src/` | Interfaz en TypeScript: `main.ts` (controlador), `editors/` (modos Diseño y Código), `ui/` (panel lateral, menús, búsqueda) y funciones puras con sus tests (`*.test.ts`). |
| `src-tauri/src/` | Núcleo en Rust: archivos (`files.rs`), imágenes (`assets.rs`), render a HTML (`render.rs`), PDF e impresión (`pdf.rs`) y apertura desde el sistema (`open_paths.rs`). |
| `docs/` | Especificación de funciones (`especificaciones.md`), relevamiento de herramientas y capturas. |

## Hacer un cambio

1. Hacé un fork y creá una rama: `git checkout -b fix/descripcion-corta`.
2. Si cambiás un comportamiento, **agregá o actualizá un test** que lo demuestre.
3. Corré los tests antes de mandar el cambio:
   ```sh
   npm test                                  # frontend
   npx tsc --noEmit                          # tipos
   cd src-tauri && cargo test && cargo clippy  # Rust
   ```
4. Si agregás o cambiás un atajo, una opción o un mensaje, actualizá el `README.md`.
5. Escribí los commits con [Conventional Commits](https://www.conventionalcommits.org/es/): `feat: …`, `fix: …`, `docs: …`, `refactor: …`, `test: …`, `chore: …`.
6. Abrí el pull request explicando **qué** cambia y **por qué**, y enlazá el issue si existe.

## Criterios del proyecto

- **Una sola vista a la vez:** Diseño o Código, nunca paneles lado a lado.
- **Solo Markdown:** sin enlaces entre notas, sin formatos propios y sin colores o elementos que no sean del propio Markdown.
- **Los archivos del usuario son sagrados:** nunca reescribir un archivo que no cambió ni pisar cambios externos sin preguntar.
- **Multiplataforma:** macOS, Windows y Linux. Si algo depende del sistema, contemplá los tres.

## Licencia de tus aportes

Al enviar un aporte, aceptás que se publique bajo la misma licencia del proyecto, **GPL-3.0-or-later**. Así tu trabajo también queda libre para todos.

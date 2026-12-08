---
title: Documento de ejemplo
---

# Documento de ejemplo

Texto con **negrita**, _cursiva_, ~~tachado~~, `código` y un [enlace interno](#tablas).

## Tablas

| Producto | Stock | Precio |
|:---------|:-----:|-------:|
| Teclado  |   12  | $ 45.000 |
| Mouse    |   30  | $ 18.500 |
| Monitor  |    4  | $ 320.000 |

## Tareas

- [x] Leer markdown
- [x] Editar markdown
- [ ] Exportar a PDF

## Código

```rust
fn main() {
    println!("Hola, Markdownly");
}
```

## Diagrama

```mermaid
graph LR
  A[Archivo .md] --> B(Modo Diseño)
  B --> C{Render}
  C --> D[Tablas]
  C --> E[Mermaid]
```

> [!NOTE]
> Las alertas estilo GitHub se muestran como una cita común y se conservan al guardar.

> [!WARNING]
> El HTML crudo dentro del markdown no se ejecuta, por seguridad.

Nota al pie[^1].

[^1]: Las notas al pie van al final del documento.

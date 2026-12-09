import { api } from "./api";
import { isExternalUrl, resolveRelative } from "./paths";

export type RenderMermaid = (source: string) => Promise<string>;

/**
 * Markdown → HTML fragment for export/copy. Rust renders the markdown (raw HTML
 * is never emitted); here diagrams become inline SVG, formulas MathML and
 * relative images data URLs, so the result needs no other files.
 */
export async function renderForExport(markdown: string, docPath: string | null, renderMermaid: RenderMermaid): Promise<string> {
  const container = document.createElement("div");
  container.innerHTML = await api.renderHtml(markdown);

  for (const code of container.querySelectorAll<HTMLElement>("pre > code.language-mermaid")) {
    const figure = document.createElement("div");
    figure.className = "diagram";
    try {
      figure.innerHTML = await renderMermaid(code.textContent ?? "");
    } catch {
      continue; // keep the code block when the diagram is invalid
    }
    code.parentElement!.replaceWith(figure);
  }

  const math = container.querySelectorAll<HTMLElement>("[data-math-style]");
  if (math.length) {
    const { default: katex } = await import("katex");
    math.forEach((el) => {
      el.innerHTML = katex.renderToString(el.textContent ?? "", {
        displayMode: el.dataset.mathStyle === "display",
        output: "mathml",
        throwOnError: false,
      });
    });
  }

  for (const img of container.querySelectorAll("img")) {
    const src = img.getAttribute("src") ?? "";
    if (!src || isExternalUrl(src) || !docPath) continue;
    try {
      img.src = await api.readImageDataUrl(resolveRelative(docPath, src));
    } catch {
      /* leave the original src */
    }
  }
  return container.innerHTML;
}

const EXPORT_CSS = `
body{max-width:80ch;margin:2.5rem auto;padding:0 1.25rem;font:16px/1.65 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Ubuntu,sans-serif;color:#1f2328;background:#fff}
h1,h2,h3,h4,h5,h6{line-height:1.25;margin:1.6em 0 .6em}h1{font-size:2em}h2{font-size:1.5em}h3{font-size:1.25em}
a{color:inherit;text-decoration:underline}img,svg{max-width:100%}
code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.9em;background:#f3f3f3;padding:.1em .3em;border-radius:4px}
pre{background:#f3f3f3;padding:1em;border-radius:6px;max-width:100%;overflow-x:hidden;white-space:pre-wrap;overflow-wrap:anywhere;word-break:break-word}pre code{background:none;padding:0}
blockquote{margin:0 0 1em;padding:0 1em;border-left:3px solid #ccc;color:#555}
table{border-collapse:collapse;margin:0 0 1em}th,td{border:1px solid #ccc;padding:.35em .8em}
hr{border:0;border-top:1px solid #ccc;margin:2em 0}.diagram{text-align:center;margin:1em 0}
.footnotes{font-size:.9em;border-top:1px solid #ccc;margin-top:2em}
@media print{body{margin:0;max-width:none}}`;

/** Wraps a rendered fragment into a self-contained HTML document. */
export function standaloneDocument(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="generator" content="Markdownly">
<title>${escapeHtml(title)}</title>
<style>${EXPORT_CSS}</style>
</head>
<body>
${bodyHtml}
</body>
</html>
`;
}

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Copies HTML to the clipboard as rich text (and its text as plain text). */
export function copyRichText(html: string): boolean {
  const holder = document.createElement("div");
  holder.contentEditable = "true";
  holder.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0;white-space:pre-wrap";
  holder.innerHTML = html;
  document.body.append(holder);
  const range = document.createRange();
  range.selectNodeContents(holder);
  const selection = window.getSelection()!;
  const previous = selection.rangeCount ? selection.getRangeAt(0) : null;
  selection.removeAllRanges();
  selection.addRange(range);
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } finally {
    selection.removeAllRanges();
    if (previous) selection.addRange(previous);
    holder.remove();
  }
  return ok;
}

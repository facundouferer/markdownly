// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";

const renderHtml = vi.fn<(source: string) => Promise<string>>();
const readImageDataUrl = vi.fn<(path: string) => Promise<string>>();
vi.mock("./api", () => ({ api: { renderHtml: (s: string) => renderHtml(s), readImageDataUrl: (p: string) => readImageDataUrl(p) } }));

const { renderForExport, standaloneDocument, escapeHtml } = await import("./export");

describe("standaloneDocument", () => {
  it("builds a self-contained document with an escaped title and neutral styles", () => {
    const html = standaloneDocument('Notas <b> & "x"', "<p>hola</p>");
    expect(html.startsWith("<!DOCTYPE html>")).toBe(true);
    expect(html).toContain("<title>Notas &lt;b&gt; &amp; &quot;x&quot;</title>");
    expect(html).toContain("<p>hola</p>");
    expect(html).toContain("white-space:pre-wrap");
    expect(html).toContain("overflow-x:hidden");
    expect(html).not.toMatch(/<link|<script/);
  });

  it("escapes html special characters", () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe("&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
  });
});

describe("renderForExport", () => {
  beforeEach(() => {
    renderHtml.mockReset();
    readImageDataUrl.mockReset();
  });

  it("inlines mermaid diagrams, formulas and relative images", async () => {
    renderHtml.mockResolvedValue(
      '<pre><code class="language-mermaid">graph TD; A--&gt;B</code></pre>' +
        '<p><span data-math-style="inline">x^2</span></p>' +
        '<p><img src="img/a.png" alt="a"><img src="https://x.com/b.png" alt="b"></p>',
    );
    readImageDataUrl.mockResolvedValue("data:image/png;base64,AAA");
    const mermaid = vi.fn(async (src: string) => `<svg data-src="${src}"></svg>`);

    const html = await renderForExport("md", "/docs/nota.md", mermaid);

    expect(mermaid).toHaveBeenCalledWith("graph TD; A-->B");
    expect(html).toContain('<div class="diagram"><svg');
    expect(html).not.toContain("language-mermaid");
    expect(html).toContain("<math");
    expect(readImageDataUrl).toHaveBeenCalledWith("/docs/img/a.png");
    expect(html).toContain('src="data:image/png;base64,AAA"');
    expect(html).toContain('src="https://x.com/b.png"');
  });

  it("keeps the code block when a diagram fails to render", async () => {
    renderHtml.mockResolvedValue('<pre><code class="language-mermaid">nope</code></pre>');
    const html = await renderForExport("md", null, async () => {
      throw new Error("bad");
    });
    expect(html).toContain("language-mermaid");
  });
});

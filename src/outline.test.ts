import { describe, expect, it } from "vitest";
import { extractOutline } from "./outline";

describe("extractOutline", () => {
  it("lists ATX headings with level, plain text and 1-based line", () => {
    const md = "# Título\n\ntexto\n\n## Sección **uno**\n### `code` y [link](x.md) ##\n";
    expect(extractOutline(md)).toEqual([
      { level: 1, text: "Título", line: 1 },
      { level: 2, text: "Sección uno", line: 5 },
      { level: 3, text: "code y link", line: 6 },
    ]);
  });

  it("supports setext headings", () => {
    expect(extractOutline("Grande\n======\n\nMediano\n-------\n")).toEqual([
      { level: 1, text: "Grande", line: 1 },
      { level: 2, text: "Mediano", line: 4 },
    ]);
  });

  it("ignores headings inside fenced code and the front matter", () => {
    const md = "---\ntitle: x\n---\n# Real\n```\n# no\n```\n~~~\n## tampoco\n~~~\n";
    expect(extractOutline(md)).toEqual([{ level: 1, text: "Real", line: 4 }]);
  });

  it("does not take a thematic break after a blank line as a setext heading", () => {
    expect(extractOutline("párrafo\n\n---\n")).toEqual([]);
  });

  it("requires a space after the hashes", () => {
    expect(extractOutline("#etiqueta\n#\n")).toEqual([]);
  });
});

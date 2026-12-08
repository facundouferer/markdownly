import { describe, expect, it } from "vitest";
import { fixSerializedMarkdown } from "./serialize";

describe("fixSerializedMarkdown", () => {
  it("unescapes GitHub alert markers inside blockquotes", () => {
    const input = "> \\[!NOTE]\n> hola\n\n> \\[!WARNING]\n> cuidado\n";
    expect(fixSerializedMarkdown(input)).toBe("> [!NOTE]\n> hola\n\n> [!WARNING]\n> cuidado\n");
  });

  it("handles every alert type and nested quote prefixes", () => {
    for (const kind of ["NOTE", "TIP", "IMPORTANT", "WARNING", "CAUTION"]) {
      expect(fixSerializedMarkdown(`> > \\[!${kind}]\n`)).toBe(`> > [!${kind}]\n`);
    }
  });

  it("leaves other escaped brackets untouched", () => {
    const input = "\\[!NOTE] fuera de una cita\n> \\[no es alerta]\n";
    expect(fixSerializedMarkdown(input)).toBe(input);
  });
});

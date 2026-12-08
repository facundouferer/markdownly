// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { Crepe } from "@milkdown/crepe";

async function roundTrip(markdown: string): Promise<string> {
  const root = document.createElement("div");
  document.body.append(root);
  const crepe = new Crepe({ root, defaultValue: markdown });
  await crepe.create();
  const out = crepe.getMarkdown();
  await crepe.destroy();
  root.remove();
  return out;
}

// Guards that the design editor keeps the GFM constructs the app promises.
describe("design editor markdown round-trip", () => {
  it("keeps tables with alignment", async () => {
    const out = await roundTrip("| a | b |\n|:--|--:|\n| 1 | 2 |\n");
    expect(out).toMatch(/\|\s*a\s*\|\s*b\s*\|/);
    expect(out).toMatch(/:-+\s*\|\s*-+:/);
  });

  it("keeps task lists", async () => {
    const out = await roundTrip("- [x] done\n- [ ] todo\n");
    expect(out).toContain("[x] done");
    expect(out).toContain("[ ] todo");
  });

  it("keeps mermaid fenced code blocks", async () => {
    const out = await roundTrip("```mermaid\ngraph TD; A-->B\n```\n");
    expect(out).toContain("```mermaid\ngraph TD; A-->B\n```");
  });

  it("keeps strikethrough, emphasis and links", async () => {
    const out = await roundTrip("~~old~~ **bold** [link](other.md)\n");
    expect(out).toContain("~~old~~");
    expect(out).toContain("**bold**");
    expect(out).toContain("[link](other.md)");
  });
});

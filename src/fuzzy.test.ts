import { describe, expect, it } from "vitest";
import { fuzzyFilter, fuzzyScore } from "./fuzzy";

describe("fuzzyScore", () => {
  it("matches subsequences case-insensitively", () => {
    expect(fuzzyScore("rdm", "README.md")).not.toBeNull();
  });

  it("returns null when characters are missing or out of order", () => {
    expect(fuzzyScore("xyz", "README.md")).toBeNull();
    expect(fuzzyScore("mr", "rm")).toBeNull();
  });

  it("matches everything with an empty query", () => {
    expect(fuzzyScore("", "a.md")).toBe(0);
  });

  it("ignores accents", () => {
    expect(fuzzyScore("guia", "docs/Guía.md")).not.toBeNull();
  });
});

describe("fuzzyFilter", () => {
  const files = ["docs/especificaciones.md", "notas/espacio.md", "src/README.md", "docs/ejemplo.md"];

  it("ranks contiguous and file-name matches first", () => {
    expect(fuzzyFilter("ejem", files, (f) => f)[0]).toBe("docs/ejemplo.md");
    expect(fuzzyFilter("readme", files, (f) => f)[0]).toBe("src/README.md");
  });

  it("drops non-matching items and keeps original order for equal scores", () => {
    expect(fuzzyFilter("zzz", files, (f) => f)).toEqual([]);
    expect(fuzzyFilter("", files, (f) => f)).toEqual(files);
  });
});

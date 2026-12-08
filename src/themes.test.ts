import { describe, expect, it } from "vitest";
import { THEMES, parseThemeChoice, resolveTheme } from "./themes";

describe("themes", () => {
  it("offers at least three concrete themes", () => {
    expect(THEMES.length).toBeGreaterThanOrEqual(3);
  });

  it("resolves 'system' to light or dark from the OS preference", () => {
    expect(resolveTheme("system", false)).toEqual({ id: "light", dark: false });
    expect(resolveTheme("system", true)).toEqual({ id: "dark", dark: true });
  });

  it("resolves a concrete theme regardless of the OS preference", () => {
    expect(resolveTheme("nord", false)).toEqual({ id: "nord", dark: true });
    expect(resolveTheme("sepia", true)).toEqual({ id: "sepia", dark: false });
  });

  it("falls back to 'system' for unknown or missing stored choices", () => {
    expect(parseThemeChoice(null)).toBe("system");
    expect(parseThemeChoice("neon")).toBe("system");
    expect(parseThemeChoice("dark")).toBe("dark");
  });
});

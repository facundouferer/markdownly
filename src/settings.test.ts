import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, clampScale, marginsCss, parseSettings } from "./settings";

describe("settings", () => {
  it("uses defaults for missing or broken stored data (autosave off, 80 columns)", () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings("{not json")).toEqual(DEFAULT_SETTINGS);
    expect(DEFAULT_SETTINGS).toEqual({
      lineWidth: "normal",
      fontScale: 1,
      autosave: false,
      margins: { top: 25, right: 30, bottom: 25, left: 30 },
    });
  });

  it("keeps valid values and drops invalid ones", () => {
    expect(parseSettings('{"lineWidth":"wide","fontScale":1.3,"autosave":true}')).toEqual({
      lineWidth: "wide",
      fontScale: 1.3,
      autosave: true,
      margins: DEFAULT_SETTINGS.margins,
    });
    expect(parseSettings('{"lineWidth":"huge","fontScale":"x","autosave":"yes"}')).toEqual(DEFAULT_SETTINGS);
  });

  it("clamps the font scale between 70% and 200%", () => {
    expect(clampScale(5)).toBe(2);
    expect(clampScale(0.1)).toBe(0.7);
    expect(clampScale(1.04)).toBe(1);
  });

  it("defaults the print/PDF margins to a classic A4 page (2.5 cm top/bottom, 3 cm left/right)", () => {
    expect(parseSettings(null).margins).toEqual({ top: 25, right: 30, bottom: 25, left: 30 });
  });

  it("keeps valid margins in millimetres and replaces invalid sides with the default", () => {
    const stored = JSON.stringify({ margins: { top: 10, right: -5, bottom: "x", left: 45.5 } });
    expect(parseSettings(stored).margins).toEqual({ top: 10, right: 30, bottom: 25, left: 45.5 });
  });

  it("builds the @page rule used when printing", () => {
    expect(marginsCss({ top: 25, right: 30, bottom: 20, left: 15 })).toBe("@page { size: A4; margin: 25mm 30mm 20mm 15mm; }");
  });
});

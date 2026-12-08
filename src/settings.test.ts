import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, clampScale, parseSettings } from "./settings";

describe("settings", () => {
  it("uses defaults for missing or broken stored data (autosave off, 80 columns)", () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings("{not json")).toEqual(DEFAULT_SETTINGS);
    expect(DEFAULT_SETTINGS).toEqual({ lineWidth: "normal", fontScale: 1, autosave: false });
  });

  it("keeps valid values and drops invalid ones", () => {
    expect(parseSettings('{"lineWidth":"wide","fontScale":1.3,"autosave":true}')).toEqual({
      lineWidth: "wide",
      fontScale: 1.3,
      autosave: true,
    });
    expect(parseSettings('{"lineWidth":"huge","fontScale":"x","autosave":"yes"}')).toEqual(DEFAULT_SETTINGS);
  });

  it("clamps the font scale between 70% and 200%", () => {
    expect(clampScale(5)).toBe(2);
    expect(clampScale(0.1)).toBe(0.7);
    expect(clampScale(1.04)).toBe(1);
  });
});

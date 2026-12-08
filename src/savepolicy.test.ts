import { describe, expect, it } from "vitest";
import { saveDecision } from "./savepolicy";

describe("saveDecision (regression B2: never overwrite newer external content silently)", () => {
  it("writes when the file on disk is the one we loaded or saved", () => {
    expect(saveDecision({ onDisk: 100, known: 100, auto: false })).toBe("write");
    expect(saveDecision({ onDisk: 100, known: 100, auto: true })).toBe("write");
  });

  it("asks before a manual save over a file changed by another program", () => {
    expect(saveDecision({ onDisk: 200, known: 100, auto: false })).toBe("ask");
  });

  it("skips autosave over a file changed by another program", () => {
    expect(saveDecision({ onDisk: 200, known: 100, auto: true })).toBe("skip");
  });

  it("writes when the file is gone or was never stat'ed (recreates it)", () => {
    expect(saveDecision({ onDisk: null, known: 100, auto: true })).toBe("write");
    expect(saveDecision({ onDisk: 200, known: null, auto: false })).toBe("write");
  });
});

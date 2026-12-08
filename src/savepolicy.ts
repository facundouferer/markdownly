export type SaveDecision = "write" | "ask" | "skip";

/**
 * Whether saving may overwrite the file. `onDisk` is its current modification
 * time, `known` the one we last loaded or wrote (null = unknown / missing).
 */
export function saveDecision(input: { onDisk: number | null; known: number | null; auto: boolean }): SaveDecision {
  const { onDisk, known, auto } = input;
  if (onDisk === null || known === null || onDisk === known) return "write";
  return auto ? "skip" : "ask";
}

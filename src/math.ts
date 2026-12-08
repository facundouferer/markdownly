import { mapProse } from "./codeaware";

/**
 * The design editor parses `$...$` as math (remark-math), which would turn
 * "De $ 45.000 a $ 18.500" into a formula. Before loading, every `$` that is
 * not a valid inline-math delimiter under the pandoc rule is escaped:
 * - the opener is followed by a non-space,
 * - the closer is preceded by a non-space and not followed by a digit.
 */
export function protectCurrency(markdown: string): string {
  return mapProse(markdown, (segment) => {
    const { text, escaped } = scan(segment);
    const math = mathDelimiters(text);
    return emit(text, (i) => escaped.has(i) || !math.has(i));
  });
}

/**
 * The editor serializes every plain `$` as `\\$`. Escapes are kept only where
 * the bare `$` would form a formula (same pandoc rule), so "Precio $ 45.000"
 * and "$HOME" come back exactly as the author wrote them.
 */
export function restoreCurrency(markdown: string): string {
  return mapProse(markdown, (segment) => {
    const { text, escaped } = scan(segment);
    const math = mathDelimiters(text);
    return emit(text, (i) => escaped.has(i) && math.has(i));
  });
}

/**
 * Removes backslashes in front of `$` and reports where they were. Other
 * escapes are kept verbatim (their positions hold the escaped character, so a
 * `\\\\` never makes the next `$` look escaped).
 */
function scan(segment: string): { text: string; escaped: Set<number> } {
  let text = "";
  const escaped = new Set<number>();
  for (let i = 0; i < segment.length; i++) {
    const ch = segment[i];
    if (ch === "\\" && segment[i + 1] === "$") {
      escaped.add(text.length);
      text += "$";
      i++;
    } else if (ch === "\\" && i + 1 < segment.length) {
      text += ch + segment[i + 1];
      i++;
    } else {
      text += ch;
    }
  }
  return { text, escaped };
}

/** Writes the text back, escaping the `$` positions selected by `escape`. */
function emit(text: string, escape: (index: number) => boolean): string {
  let out = "";
  for (let i = 0; i < text.length; i++) out += text[i] === "$" && escape(i) ? "\\$" : text[i];
  return out;
}

/** Indexes of `$` that delimit math (`$$...$$` runs and valid `$...$` pairs). */
function mathDelimiters(text: string): Set<number> {
  const result = new Set<number>();
  let i = 0;
  while (i < text.length) {
    if (text[i] === "\\") {
      i += 2;
      continue;
    }
    if (text[i] !== "$") {
      i++;
      continue;
    }
    if (text[i + 1] === "$") {
      const close = text.indexOf("$$", i + 2);
      const end = close === -1 ? i + 2 : close + 2;
      for (let j = i; j < end; j++) if (text[j] === "$") result.add(j);
      i = end;
      continue;
    }
    const closer = findMathCloser(text, i);
    if (closer === -1) {
      i++;
    } else {
      result.add(i);
      result.add(closer);
      i = closer + 1;
    }
  }
  return result;
}

function findMathCloser(text: string, open: number): number {
  const first = text[open + 1];
  if (first === undefined || /\s/.test(first)) return -1;
  for (let j = open + 1; j < text.length; j++) {
    if (text[j] === "\\") {
      j++;
      continue;
    }
    if (text[j] !== "$") continue;
    if (text[j + 1] === "$") return -1;
    const before = text[j - 1];
    const after = text[j + 1];
    if (/\s/.test(before) || (after !== undefined && /\d/.test(after))) return -1;
    return j;
  }
  return -1;
}

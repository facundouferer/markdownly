/**
 * Applies `fn` to the prose parts of a markdown document only: fenced code
 * blocks (also inside blockquotes), indented code, `$$` display-math blocks
 * and inline code spans are passed through unchanged. `fn` receives
 * single-line prose segments. When unsure whether a line is code, it is left
 * untouched: changing code would corrupt it, leaving prose alone is harmless.
 */
export function mapProse(markdown: string, fn: (segment: string) => string): string {
  const lines = markdown.split("\n");
  let fence: string | null = null;
  let displayMath = false;

  return lines
    .map((line) => {
      const quote = /^(?:[ \t]{0,3}>[ \t]?)*/.exec(line)![0];
      const content = line.slice(quote.length);
      const trimmed = content.trimStart();
      if (fence) {
        const close = /^(`{3,}|~{3,})[ \t]*$/.exec(trimmed);
        if (close && close[1][0] === fence[0] && close[1].length >= fence.length) fence = null;
        return line;
      }
      const open = /^(`{3,}|~{3,})/.exec(trimmed);
      if (open && content.length - trimmed.length < 4) {
        fence = open[1];
        return line;
      }
      if (/^( {4}|\t)/.test(content)) return line; // indented code (or a nested list paragraph)
      if (trimmed.startsWith("$$") && trimmed.trim() === "$$") {
        displayMath = !displayMath;
        return line;
      }
      if (displayMath) return line;
      return mapOutsideCodeSpans(line, fn);
    })
    .join("\n");
}

function mapOutsideCodeSpans(line: string, fn: (segment: string) => string): string {
  let out = "";
  let i = 0;
  while (i < line.length) {
    const tick = line.indexOf("`", i);
    if (tick === -1) break;
    let run = tick;
    while (line[run] === "`") run++;
    const ticks = line.slice(tick, run);
    const close = findClosingTicks(line, run, ticks.length);
    if (close === -1) {
      out += fn(line.slice(i, run));
      i = run;
      continue;
    }
    out += fn(line.slice(i, tick)) + line.slice(tick, close + ticks.length);
    i = close + ticks.length;
  }
  return out + fn(line.slice(i));
}

function findClosingTicks(line: string, from: number, count: number): number {
  let i = from;
  while (i < line.length) {
    const tick = line.indexOf("`", i);
    if (tick === -1) return -1;
    let run = tick;
    while (line[run] === "`") run++;
    if (run - tick === count) return tick;
    i = run;
  }
  return -1;
}

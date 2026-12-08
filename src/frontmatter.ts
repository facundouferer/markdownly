/**
 * Splits a leading YAML front matter block (`---` ... `---`) from the body.
 * The design editor does not understand front matter, so it only ever sees
 * the body; the front matter is kept verbatim and re-attached on save.
 */
export function splitFrontMatter(text: string): { frontMatter: string; body: string } {
  const match = /^---\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/.exec(text);
  if (!match) return { frontMatter: "", body: text };
  return { frontMatter: match[0], body: text.slice(match[0].length) };
}

export function joinFrontMatter(frontMatter: string, body: string): string {
  return frontMatter + body;
}

import { splitFrontMatter } from "./frontmatter";

export type DocStats = { words: number; chars: number; readingMinutes: number };

const WORDS_PER_MINUTE = 200;
const WORD = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu;

/** Counts words and characters of the text a reader sees, not the syntax. */
export function countStats(markdown: string): DocStats {
  const text = renderedText(splitFrontMatter(markdown).body);
  const words = text.match(WORD)?.length ?? 0;
  const chars = text.replace(/\r?\n/g, "").length;
  return { words, chars, readingMinutes: Math.ceil(words / WORDS_PER_MINUTE) };
}

function renderedText(body: string): string {
  return body
    .split("\n")
    .filter((line) => !/^\s*(`{3,}|~{3,})/.test(line) && !/^\s*\|?\s*:?-{3,}/.test(line))
    .map((line) =>
      line
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
        .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
        .replace(/^\s{0,3}(#{1,6}\s+|>\s?|[-*+]\s+(\[[ xX]\]\s+)?|\d+[.)]\s+)/, "")
        .replace(/[*_~`|]/g, "")
        .replace(/<!--.*?-->/g, ""),
    )
    .join("\n")
    .trim();
}

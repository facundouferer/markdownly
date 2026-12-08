import { splitFrontMatter } from "./frontmatter";

export type OutlineItem = { level: number; text: string; line: number };

/** Headings of a markdown document (ATX and setext), skipping code and front matter. */
export function extractOutline(markdown: string): OutlineItem[] {
  const { frontMatter } = splitFrontMatter(markdown);
  const skip = frontMatter ? frontMatter.split("\n").length - 1 : 0;
  const lines = markdown.split("\n");
  const items: OutlineItem[] = [];
  let fence: string | null = null;

  for (let i = skip; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trimStart();
    if (fence) {
      if (trimmed.startsWith(fence)) fence = null;
      continue;
    }
    const open = /^(`{3,}|~{3,})/.exec(trimmed);
    if (open) {
      fence = open[1];
      continue;
    }

    const atx = /^ {0,3}(#{1,6})[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/.exec(line);
    if (atx) {
      items.push({ level: atx[1].length, text: plainText(atx[2]), line: i + 1 });
      continue;
    }

    const next = lines[i + 1];
    if (next !== undefined && line.trim() && !/^ {0,3}[>\-*+]|^ {0,3}\d+[.)]/.test(line)) {
      const setext = /^ {0,3}(=+|-+)[ \t]*$/.exec(next);
      if (setext) {
        items.push({ level: setext[1][0] === "=" ? 1 : 2, text: plainText(line.trim()), line: i + 1 });
        i++;
      }
    }
  }
  return items;
}

/** Strips inline markdown so a heading reads as plain text. */
export function plainText(inline: string): string {
  return inline
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/`+([^`]*)`+/g, "$1")
    .replace(/(\*\*|__|\*|_|~~)(.+?)\1/g, "$2")
    .replace(/\\([\\`*_{}[\]()#+\-.!$])/g, "$1")
    .trim();
}

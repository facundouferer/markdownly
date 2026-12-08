import { describe, expect, it } from "vitest";
import { countStats } from "./stats";

describe("countStats", () => {
  it("counts words of the rendered text, not markdown syntax", () => {
    const md = "# Hola mundo\n\nTexto **en negrita** y [un enlace](https://x.com).\n\n- [x] tarea hecha\n";
    expect(countStats(md).words).toBe(10);
  });

  it("ignores front matter, image urls and fence markers", () => {
    const md = "---\ntitle: algo largo aquí\n---\n![alt](img/a.png)\n```js\nlet x = 1\n```\n";
    expect(countStats(md).words).toBe(4); // alt, let, x, 1
  });

  it("counts characters without line breaks and estimates reading time at 200 wpm", () => {
    const words = Array.from({ length: 401 }, () => "palabra").join(" ");
    const stats = countStats(words);
    expect(stats.words).toBe(401);
    expect(stats.readingMinutes).toBe(3);
    expect(countStats("ab\ncd").chars).toBe(4);
  });

  it("reports zero for an empty document", () => {
    expect(countStats("")).toEqual({ words: 0, chars: 0, readingMinutes: 0 });
  });

  it("treats contractions and hyphenated words as one word", () => {
    expect(countStats("auto-guardado d'Artagnan").words).toBe(2);
  });
});

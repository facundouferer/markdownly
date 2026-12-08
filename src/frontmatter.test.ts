import { describe, expect, it } from "vitest";
import { joinFrontMatter, splitFrontMatter } from "./frontmatter";

describe("splitFrontMatter", () => {
  it("separates a leading front matter block and keeps it verbatim", () => {
    const text = "---\ntitle: x\ntags: [a]\n---\n# Body\n";
    expect(splitFrontMatter(text)).toEqual({
      frontMatter: "---\ntitle: x\ntags: [a]\n---\n",
      body: "# Body\n",
    });
  });

  it("supports CRLF line endings", () => {
    const { frontMatter, body } = splitFrontMatter("---\r\na: 1\r\n---\r\ntext");
    expect(frontMatter).toBe("---\r\na: 1\r\n---\r\n");
    expect(body).toBe("text");
  });

  it("returns the whole text as body when there is no front matter", () => {
    expect(splitFrontMatter("# Title\n\n---\n")).toEqual({ frontMatter: "", body: "# Title\n\n---\n" });
  });

  it("ignores a thematic break that is not at the start", () => {
    const text = "intro\n---\na: 1\n---\n";
    expect(splitFrontMatter(text).frontMatter).toBe("");
  });

  it("round-trips through join", () => {
    const text = "---\na: 1\n---\n\n# Body\n";
    const { frontMatter, body } = splitFrontMatter(text);
    expect(joinFrontMatter(frontMatter, body)).toBe(text);
  });
});

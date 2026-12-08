import { describe, expect, it } from "vitest";
import { imageFileName, baseName, dirName, isExternalUrl, isImagePath, isMarkdownPath, joinPath, pushRecent, resolveRelative } from "./paths";

describe("paths", () => {
  it("splits names and directories on both separators", () => {
    expect(baseName("/a/b/c.md")).toBe("c.md");
    expect(baseName("C:\\docs\\x.md")).toBe("x.md");
    expect(dirName("/a/b/c.md")).toBe("/a/b");
    expect(dirName("C:\\docs\\x.md")).toBe("C:\\docs");
  });

  it("joins using the directory's separator", () => {
    expect(joinPath("/a/b", "c.md")).toBe("/a/b/c.md");
    expect(joinPath("C:\\docs", "x.md")).toBe("C:\\docs\\x.md");
  });

  it("resolves relative paths against the file's directory", () => {
    expect(resolveRelative("/a/b/c.md", "../d/e.md")).toBe("/a/d/e.md");
    expect(resolveRelative("/a/b/c.md", "./img%20uno.png")).toBe("/a/b/img uno.png");
    expect(resolveRelative("C:\\docs\\x.md", "assets/a.png")).toBe("C:\\docs\\assets\\a.png");
  });

  it("detects external urls, images and markdown files", () => {
    expect(isExternalUrl("https://x.com/a.png")).toBe(true);
    expect(isExternalUrl("data:image/png;base64,xx")).toBe(true);
    expect(isExternalUrl("//cdn.x/a.png")).toBe(true);
    expect(isExternalUrl("assets/a.png")).toBe(false);
    expect(isImagePath("a/B.PNG")).toBe(true);
    expect(isImagePath("a/b.md")).toBe(false);
    expect(isMarkdownPath("x.Markdown")).toBe(true);
  });
});

describe("pushRecent", () => {
  it("puts the path first, removes duplicates and caps the list", () => {
    expect(pushRecent(["/b", "/a", "/c"], "/a", 3)).toEqual(["/a", "/b", "/c"]);
    expect(pushRecent(["/a", "/b", "/c"], "/d", 3)).toEqual(["/d", "/a", "/b"]);
  });
});

describe("imageFileName", () => {
  it("keeps names that already have an image extension", () => {
    expect(imageFileName("foto.PNG", "image/png")).toBe("foto.PNG");
  });

  it("adds an extension from the mime type when missing or wrong", () => {
    expect(imageFileName("blob", "image/png")).toBe("blob.png");
    expect(imageFileName("", "image/svg+xml")).toBe("imagen.svg");
    expect(imageFileName("captura", "image/jpeg")).toBe("captura.jpg");
    expect(imageFileName("x", "application/octet-stream")).toBe("x.png");
  });
});

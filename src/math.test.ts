import { describe, expect, it } from "vitest";
import { protectCurrency, restoreCurrency } from "./math";

describe("protectCurrency (before loading into the design editor)", () => {
  it("escapes lone dollar signs used as currency", () => {
    expect(protectCurrency("Precio $ 45.000.")).toBe("Precio \\$ 45.000.");
  });

  it("escapes two currency amounts on the same line so they are not read as math", () => {
    expect(protectCurrency("De $ 45.000 a $ 18.500")).toBe("De \\$ 45.000 a \\$ 18.500");
  });

  it("keeps valid inline math untouched", () => {
    expect(protectCurrency("Área $x^2$ y $a+b$.")).toBe("Área $x^2$ y $a+b$.");
  });

  it("does not treat a closer followed by a digit as math (pandoc rule)", () => {
    expect(protectCurrency("cuesta $20 o $30")).toBe("cuesta \\$20 o \\$30");
  });

  it("keeps display math blocks and $$ untouched", () => {
    const text = "$$\na + $ b\n$$\n\nInline $$x$$ ok";
    expect(protectCurrency(text)).toBe(text);
  });

  it("does not touch code spans or fenced code", () => {
    const text = "`echo $HOME` y\n\n```sh\nprice=$ 5\n```\n";
    expect(protectCurrency(text)).toBe(text);
  });

  it("leaves already escaped dollars alone", () => {
    expect(protectCurrency("vale \\$ 5")).toBe("vale \\$ 5");
  });
});

describe("code detection (regressions)", () => {
  it("does not touch fenced code inside blockquotes", () => {
    const text = "> ```sh\n> echo $HOME $ 5\n> ```\n";
    expect(protectCurrency(text)).toBe(text);
    expect(restoreCurrency("> ```sh\n> a \\$ 5\n> ```\n")).toBe("> ```sh\n> a \\$ 5\n> ```\n");
  });

  it("does not touch indented code blocks", () => {
    const text = "texto\n\n    echo $HOME $ 5\n\tprice=$ 3\n";
    expect(protectCurrency(text)).toBe(text);
  });

  it("only closes a fence with a bare fence of the same kind and length", () => {
    const text = "````md\n```js\n$ 5\n```\n````\nPrecio $ 5";
    expect(protectCurrency(text)).toBe("````md\n```js\n$ 5\n```\n````\nPrecio \\$ 5");
  });
});

describe("restoreCurrency (after serializing the design editor)", () => {
  it("unescapes lone dollars before letters that cannot start math", () => {
    expect(restoreCurrency("Use \\$HOME ok")).toBe("Use $HOME ok");
  });

  it("keeps escapes that would otherwise create a formula", () => {
    expect(restoreCurrency("de \\$a a \\$b y \\$x\\$")).toBe("de $a a $b y \\$x\\$");
  });

  it("unescapes currency dollars followed by a space or a digit", () => {
    expect(restoreCurrency("Precio \\$ 45.000 y \\$30")).toBe("Precio $ 45.000 y $30");
  });

  it("keeps escaped dollars that could start math", () => {
    expect(restoreCurrency("literal \\$x\\$")).toBe("literal \\$x\\$");
  });

  it("does not touch code", () => {
    const text = "`a \\$ 5`\n\n```\n\\$ 5\n```\n";
    expect(restoreCurrency(text)).toBe(text);
  });

  it("round-trips currency through protect and restore", () => {
    const text = "De $ 45.000 a $ 18.500 y $x^2$";
    expect(restoreCurrency(protectCurrency(text))).toBe(text);
  });
});

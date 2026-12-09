// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { DesignEditor } from "./design";

const editors: DesignEditor[] = [];

async function make(body: string, readonly = false) {
  const root = document.createElement("div");
  document.body.append(root);
  const editor = await DesignEditor.create({
    root,
    body,
    dark: false,
    readonly,
    onChange: () => {},
    renderPreview: () => null,
    resolveImage: (src) => src,
    uploadImage: async () => "assets/x.png",
  });
  editors.push(editor);
  return { editor, root };
}

afterEach(async () => {
  for (const e of editors.splice(0)) await e.destroy();
  document.body.replaceChildren();
});

describe("DesignEditor", () => {
  it("keeps currency, math and alerts as authored (R6, D2)", async () => {
    const body = "Precio $ 45.000 y $ 18.500, área $x^2$.\n\n> [!NOTE]\n> hola\n";
    const { editor } = await make(body);
    expect(editor.markdown()).toBe(body);
  });

  it("finds case-insensitive matches and replaces them all (N3)", async () => {
    const { editor } = await make("Hola mundo. HOLA de nuevo.\n\n- hola en lista\n");
    expect(editor.find.setQuery("hola")).toBe(3);
    expect(editor.find.current()).toBe(0);
    editor.find.next();
    expect(editor.find.current()).toBe(1);
    expect(editor.find.replaceAll("Chau")).toBe(3);
    expect(editor.markdown()).toBe("Chau mundo. Chau de nuevo.\n\n- Chau en lista\n");
  });

  it("replaces only the current match", async () => {
    const { editor } = await make("uno dos uno\n");
    editor.find.setQuery("uno");
    editor.find.next();
    editor.find.replaceCurrent("tres");
    expect(editor.markdown()).toBe("uno dos tres\n");
  });

  it("turns the current block into a heading (E5)", async () => {
    const { editor } = await make("Título\n");
    editor.heading(2);
    expect(editor.markdown()).toBe("## Título\n");
  });

  it("blocks edits in read-only mode (R8)", async () => {
    const { editor } = await make("texto\n", true);
    editor.find.setQuery("texto");
    expect(editor.find.replaceAll("otro")).toBe(0);
    expect(editor.markdown()).toBe("texto\n");
  });

  it("shows raw HTML as inert text, never as live elements (S3)", async () => {
    const { root } = await make("<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\n<b onclick=x>b</b>\n");
    expect(root.querySelectorAll("script, [onerror], [onclick]").length).toBe(0);
  });

  it("returns the whole document as selection markdown when nothing is selected (X-3)", async () => {
    const { editor } = await make("# A\n\ntexto\n");
    expect(editor.selectionMarkdown()).toBe("# A\n\ntexto\n");
  });

  it("tracks modifications structurally and is clean again after undoing the change (N10)", async () => {
    const { editor } = await make("hola mundo\n");
    expect(editor.isModified()).toBe(true); // never marked clean yet
    editor.markClean();
    expect(editor.isModified()).toBe(false);
    editor.find.setQuery("hola");
    editor.find.replaceAll("chau");
    expect(editor.isModified()).toBe(true);
    editor.find.setQuery("chau");
    editor.find.replaceAll("hola");
    expect(editor.isModified()).toBe(false);
  });

  it("never alters dollars inside quoted or indented code (regression B1)", async () => {
    const body = "> ```sh\n> echo $HOME\n> ```\n\nUse $HOME y $ 5\n";
    const { editor } = await make(body);
    expect(editor.markdown()).toBe(body);
  });

  it("does not reformat tables, lists or emphasis that were not edited (E10)", async () => {
    const body = "* uno\n* dos\n\n__fuerte__ y *cursiva*\n\n```mermaid\ngraph TD; A-->B\n```\n";
    const { editor } = await make(body);
    expect(editor.markdown()).toBe(body);
  });

  it("enables line wrapping on fenced code blocks so they respect margins without horizontal scroll", async () => {
    const body = "```ts\nconst longLine = 'a'.repeat(200);\n```\n";
    const { editor, root } = await make(body);
    const view = (editor as unknown as { view: import("@milkdown/kit/prose/view").EditorView }).view;
    let codePos = -1;
    view.state.doc.descendants((node, pos) => {
      if (node.type.name === "code_block") {
        codePos = pos;
        return false;
      }
      return true;
    });
    expect(codePos).toBeGreaterThanOrEqual(0);
    const { NodeSelection } = await import("@milkdown/kit/prose/state");
    view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, codePos)));
    const cmContent = root.querySelector(".milkdown-code-block .cm-content");
    expect(cmContent?.classList.contains("cm-lineWrapping")).toBe(true);
  });
});

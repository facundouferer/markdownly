// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { undo } from "@codemirror/commands";
import { CodeEditor } from "./code";

const editors: CodeEditor[] = [];

function make(text: string) {
  const parent = document.createElement("div");
  document.body.append(parent);
  const editor = new CodeEditor({ parent, dark: false, onChange: () => {}, onSave: () => {}, uploadImage: async () => "assets/x.png" });
  editor.load(text);
  editors.push(editor);
  return editor;
}

function select(editor: CodeEditor, from: number, to: number) {
  editor.view.dispatch({ selection: { anchor: from, head: to } });
}

afterEach(() => {
  editors.splice(0).forEach((e) => e.view.destroy());
  document.body.replaceChildren();
});

describe("CodeEditor", () => {
  it("wraps and unwraps the selection with bold and italic markers (E5)", () => {
    const editor = make("hola mundo");
    select(editor, 0, 4);
    editor.bold();
    expect(editor.text()).toBe("**hola** mundo");
    select(editor, 0, 8);
    editor.bold();
    expect(editor.text()).toBe("hola mundo");
    select(editor, 5, 10);
    editor.italic();
    expect(editor.text()).toBe("hola _mundo_");
  });

  it("toggles heading levels on the current line (E5)", () => {
    const editor = make("Título\notra");
    select(editor, 0, 0);
    editor.heading(2);
    expect(editor.text()).toBe("## Título\notra");
    editor.heading(3);
    expect(editor.text()).toBe("### Título\notra");
    editor.heading(3);
    expect(editor.text()).toBe("Título\notra");
  });

  it("wraps the selection when typing a pairing character (E7)", () => {
    const editor = make("palabra");
    select(editor, 0, 7);
    const handled = editor.view.state.facet(
      (editor.view.constructor as typeof import("@codemirror/view").EditorView).inputHandler,
    ).some((h) => h(editor.view, 0, 7, "`", () => editor.view.state.update({})));
    expect(handled).toBe(true);
    expect(editor.text()).toBe("`palabra`");
  });

  it("loads each document with a fresh undo history (E8)", () => {
    const editor = make("primero");
    editor.view.dispatch({ changes: { from: 7, insert: "!" } });
    editor.load("segundo");
    undo(editor.view);
    expect(editor.text()).toBe("segundo");
  });

  it("finds and replaces all matches (N3)", () => {
    const editor = make("uno dos uno tres uno");
    expect(editor.find.setQuery("uno")).toBe(3);
    expect(editor.find.replaceAll("1")).toBe(3);
    expect(editor.text()).toBe("1 dos 1 tres 1");
  });

  it("ignores edits in read-only mode (R8)", () => {
    const editor = make("texto");
    editor.setReadonly(true);
    select(editor, 0, 5);
    editor.bold();
    editor.heading(1);
    expect(editor.text()).toBe("texto");
    expect(editor.view.state.readOnly).toBe(true);
  });

  it("inserts image references with angle brackets for paths with spaces (E6)", () => {
    const editor = make("");
    editor.insertImage("assets/mi foto.png", "foto");
    expect(editor.text()).toBe("![foto](<assets/mi foto.png>)");
  });

  it("enables line wrapping in code mode", () => {
    const editor = make("const x = 1;");
    expect(editor.view.dom.querySelector(".cm-content")?.classList.contains("cm-lineWrapping")).toBe(true);
  });
});

import { EditorView, basicSetup } from "codemirror";
import { Compartment, EditorSelection, EditorState, type Extension } from "@codemirror/state";
import { keymap } from "@codemirror/view";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { languages } from "@codemirror/language-data";
import { oneDark } from "@codemirror/theme-one-dark";
import {
  SearchQuery,
  findNext,
  findPrevious,
  getSearchQuery,
  replaceAll,
  replaceNext,
  search,
  setSearchQuery,
} from "@codemirror/search";
import type { EditorAdapter, FindTarget } from "./types";

export type CodeOptions = {
  parent: HTMLElement;
  dark: boolean;
  onChange: () => void;
  onSave: () => void;
  uploadImage: (file: File) => Promise<string>;
};

/** Characters that wrap the selection when typed over it (Typora-style). */
const WRAP_CHARS = new Set(["*", "_", "`", "~", "=", '"', "(", "[", "{"]);
const CLOSING: Record<string, string> = { "(": ")", "[": "]", "{": "}" };

export class CodeEditor implements EditorAdapter {
  readonly view: EditorView;
  private readonly theme = new Compartment();
  private readonly readOnly = new Compartment();
  private extensions: Extension[];

  constructor(private readonly opts: CodeOptions) {
    this.extensions = [
      basicSetup,
      search({ top: true }),
      EditorView.lineWrapping,
      markdown({ base: markdownLanguage, codeLanguages: languages }),
      markdownLanguage.data.of({ closeBrackets: { brackets: ["(", "[", "{", '"', "`"] } }),
      EditorView.contentAttributes.of({ spellcheck: "true", lang: "es", autocorrect: "on" }),
      this.theme.of(opts.dark ? oneDark : []),
      this.readOnly.of([]),
      keymap.of([
        { key: "Mod-s", preventDefault: true, run: () => (opts.onSave(), true) },
        { key: "Mod-b", run: () => (this.bold(), true) },
        { key: "Mod-i", run: () => (this.italic(), true) },
        { key: "Mod-k", run: () => (this.link(), true) },
        ...[1, 2, 3, 4, 5, 6].map((n) => ({ key: `Mod-${n}`, run: () => (this.heading(n), true) })),
      ]),
      EditorView.inputHandler.of((view, from, to, text) => {
        if (from === to || !WRAP_CHARS.has(text)) return false;
        const close = CLOSING[text] ?? text;
        view.dispatch(
          view.state.changeByRange((range) => ({
            changes: [
              { from: range.from, insert: text },
              { from: range.to, insert: close },
            ],
            range: EditorSelection.range(range.from + 1, range.to + 1),
          })),
        );
        return true;
      }),
      EditorView.domEventHandlers({
        paste: (event) => {
          const file = [...(event.clipboardData?.files ?? [])].find((f) => f.type.startsWith("image/"));
          if (!file || this.view.state.readOnly) return false;
          event.preventDefault();
          void opts.uploadImage(file).then((src) => this.insertImage(src, file.name.replace(/\.[^.]+$/, "")));
          return true;
        },
      }),
      EditorView.updateListener.of((u) => u.docChanged && opts.onChange()),
    ];
    this.view = new EditorView({ parent: opts.parent, state: this.newState("") });
  }

  private newState(doc: string): EditorState {
    return EditorState.create({ doc, extensions: this.extensions });
  }

  /** Loads a document with a fresh undo history (history never crosses files). */
  load(text: string) {
    const readonly = this.view.state.readOnly;
    this.view.setState(this.newState(text));
    this.setReadonly(readonly);
  }

  text(): string {
    return this.view.state.doc.toString();
  }

  setDark(dark: boolean) {
    this.view.dispatch({ effects: this.theme.reconfigure(dark ? oneDark : []) });
  }

  focus() {
    this.view.focus();
  }

  setReadonly(readonly: boolean) {
    this.view.dispatch({
      effects: this.readOnly.reconfigure(readonly ? [EditorState.readOnly.of(true), EditorView.editable.of(false)] : []),
    });
  }

  private wrap(before: string, after = before) {
    if (this.view.state.readOnly) return;
    this.view.dispatch(
      this.view.state.changeByRange((range) => {
        const selected = this.view.state.sliceDoc(range.from, range.to);
        if (selected.startsWith(before) && selected.endsWith(after) && selected.length >= before.length + after.length) {
          const inner = selected.slice(before.length, selected.length - after.length);
          return { changes: { from: range.from, to: range.to, insert: inner }, range: EditorSelection.range(range.from, range.from + inner.length) };
        }
        return {
          changes: [
            { from: range.from, insert: before },
            { from: range.to, insert: after },
          ],
          range: EditorSelection.range(range.from + before.length, range.to + before.length),
        };
      }),
    );
  }

  bold() {
    this.wrap("**");
  }
  italic() {
    this.wrap("_");
  }
  link() {
    this.wrap("[", "]()");
  }

  heading(level: number) {
    if (this.view.state.readOnly) return;
    const line = this.view.state.doc.lineAt(this.view.state.selection.main.head);
    const rest = line.text.replace(/^ {0,3}#{1,6}\s+/, "");
    const marker = "#".repeat(level) + " ";
    const insert = line.text.startsWith(marker) ? rest : marker + rest;
    this.view.dispatch({ changes: { from: line.from, to: line.to, insert } });
  }

  insertImage(src: string, alt: string) {
    const pos = this.view.state.selection.main.head;
    const insert = `![${alt}](${src.includes(" ") ? `<${src}>` : src})`;
    this.view.dispatch({ changes: { from: pos, insert }, selection: { anchor: pos + insert.length } });
  }

  goToLine(line: number) {
    const doc = this.view.state.doc;
    const target = doc.line(Math.min(Math.max(line, 1), doc.lines));
    this.view.dispatch({ selection: { anchor: target.from }, effects: EditorView.scrollIntoView(target.from, { y: "start" }) });
    this.focus();
  }

  revealHeading(_index: number, line: number) {
    this.goToLine(line);
  }

  selectionMarkdown(): string {
    const { from, to } = this.view.state.selection.main;
    return from === to ? this.text() : this.view.state.sliceDoc(from, to);
  }

  readonly find: FindTarget = (() => {
    const matchRanges = (): { from: number; to: number }[] => {
      const query = getSearchQuery(this.view.state);
      if (!query.valid) return [];
      const out: { from: number; to: number }[] = [];
      const cursor = query.getCursor(this.view.state);
      for (let r = cursor.next(); !r.done; r = cursor.next()) out.push(r.value);
      return out;
    };
    const currentIndex = () => {
      const sel = this.view.state.selection.main;
      return matchRanges().findIndex((m) => m.from === sel.from && m.to === sel.to);
    };
    const setReplace = (replace: string) => {
      const q = getSearchQuery(this.view.state);
      this.view.dispatch({ effects: setSearchQuery.of(new SearchQuery({ search: q.search, replace, literal: true })) });
    };
    return {
      setQuery: (q: string) => {
        this.view.dispatch({ effects: setSearchQuery.of(new SearchQuery({ search: q, literal: true })) });
        const count = q ? matchRanges().length : 0;
        if (count) {
          this.view.dispatch({ selection: { anchor: 0 } });
          findNext(this.view);
        }
        return count;
      },
      current: currentIndex,
      next: () => void findNext(this.view),
      prev: () => void findPrevious(this.view),
      replaceCurrent: (text: string) => {
        setReplace(text);
        replaceNext(this.view);
      },
      replaceAll: (text: string) => {
        const count = matchRanges().length;
        setReplace(text);
        replaceAll(this.view);
        return count;
      },
      clear: () => {
        this.view.dispatch({ effects: setSearchQuery.of(new SearchQuery({ search: "" })) });
      },
    };
  })();
}

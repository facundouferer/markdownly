import { Crepe } from "@milkdown/crepe";
import { editorViewCtx, serializerCtx, schemaCtx, commandsCtx } from "@milkdown/kit/core";
import {
  insertImageCommand,
  toggleEmphasisCommand,
  toggleStrongCommand,
  wrapInHeadingCommand,
} from "@milkdown/kit/preset/commonmark";
import { toggleLinkCommand } from "@milkdown/kit/component/link-tooltip";
import { TextSelection } from "@milkdown/kit/prose/state";
import type { EditorView } from "@milkdown/kit/prose/view";
import type { Node as PMNode } from "@milkdown/kit/prose/model";
import { languages } from "@codemirror/language-data";
import { oneDark } from "@codemirror/theme-one-dark";
import { EditorView as CodeMirrorView } from "@codemirror/view";
import { fixSerializedMarkdown } from "../serialize";
import { protectCurrency, restoreCurrency } from "../math";
import type { EditorAdapter, FindTarget } from "./types";

export type DesignOptions = {
  root: HTMLElement;
  body: string;
  dark: boolean;
  readonly: boolean;
  onChange: () => void;
  renderPreview: (lang: string, content: string, apply: (v: null | string | HTMLElement) => void) => unknown;
  /** Maps a markdown image src to something the webview can display. */
  resolveImage: (src: string) => Promise<string> | string;
  /** Stores an uploaded/pasted image and returns the src to write in markdown. */
  uploadImage: (file: File) => Promise<string>;
};

type Match = { from: number; to: number };

export class DesignEditor implements EditorAdapter {
  /** Document snapshot of the last load/save; null means modified since load. */
  private cleanDoc: PMNode | null = null;

  private constructor(private readonly crepe: Crepe) {}

  /** The current document (immutable), to mark clean once it is saved. */
  snapshot(): PMNode {
    return this.view.state.doc;
  }

  /** Marks `doc` (by default the current content) as the saved state. */
  markClean(doc: PMNode = this.view.state.doc) {
    this.cleanDoc = doc;
  }

  /** Cheap structural comparison (no serialization), so it can run on every change. */
  isModified(): boolean {
    return this.cleanDoc === null || !this.view.state.doc.eq(this.cleanDoc);
  }

  static async create(opts: DesignOptions): Promise<DesignEditor> {
    opts.root.replaceChildren();
    const crepe = new Crepe({
      root: opts.root,
      defaultValue: protectCurrency(opts.body),
      featureConfigs: {
        [Crepe.Feature.Placeholder]: { text: "Escribí algo, o usá / para insertar bloques…", mode: "doc" },
        // No side handle (drag / "+"): new lines are added with Enter; "/" still inserts blocks.
        [Crepe.Feature.BlockEdit]: { blockHandle: { shouldShow: () => false } },
        [Crepe.Feature.CodeMirror]: {
          renderPreview: opts.renderPreview as never,
          languages,
          theme: opts.dark ? oneDark : [],
          extensions: [CodeMirrorView.lineWrapping],
          searchPlaceholder: "Buscar lenguaje…",
          noResultText: "Sin resultados",
          previewLabel: "Vista previa",
          previewToggleText: (previewOnly: boolean) => (previewOnly ? "Editar" : "Ocultar"),
        },
        [Crepe.Feature.ImageBlock]: {
          proxyDomURL: opts.resolveImage,
          onUpload: opts.uploadImage,
          inlineUploadButton: "Subir",
          inlineUploadPlaceholderText: "o pegá un enlace",
          blockUploadButton: "Subir imagen",
          blockUploadPlaceholderText: "o pegá un enlace",
          blockCaptionPlaceholderText: "Descripción de la imagen",
          blockConfirmButton: "Confirmar",
          inlineConfirmButton: "Confirmar",
        },
      },
    });
    crepe.on((listener) => listener.markdownUpdated(() => opts.onChange()));
    await crepe.create();
    crepe.setReadonly(opts.readonly);

    const editor = new DesignEditor(crepe);
    editor.installImagePaste(opts.root, opts.uploadImage);
    return editor;
  }

  /** Document body as markdown, with the serializer's quirks repaired. */
  markdown(): string {
    return restoreCurrency(fixSerializedMarkdown(this.crepe.getMarkdown()));
  }

  async destroy() {
    this.find.clear();
    await this.crepe.destroy();
  }

  private get view(): EditorView {
    return this.crepe.editor.ctx.get(editorViewCtx);
  }

  private run<T>(key: { key: unknown } | unknown, payload?: T) {
    const commands = this.crepe.editor.ctx.get(commandsCtx);
    commands.call((key as { key: never }).key, payload as never);
    this.view.focus();
  }

  focus() {
    this.view.focus();
  }

  setReadonly(readonly: boolean) {
    this.crepe.setReadonly(readonly);
  }

  heading(level: number) {
    this.run(wrapInHeadingCommand, level);
  }
  bold() {
    this.run(toggleStrongCommand);
  }
  italic() {
    this.run(toggleEmphasisCommand);
  }
  link() {
    this.run(toggleLinkCommand);
  }

  insertImage(src: string, alt: string) {
    this.run(insertImageCommand, { src, alt });
  }

  revealHeading(index: number) {
    let count = 0;
    let target = -1;
    this.view.state.doc.descendants((node, pos) => {
      if (target !== -1) return false;
      if (node.type.name === "heading") {
        if (count === index) target = pos;
        count++;
        return false;
      }
      return true;
    });
    if (target === -1) return;
    const dom = this.view.nodeDOM(target);
    if (dom instanceof HTMLElement) dom.scrollIntoView({ block: "start" });
    const tr = this.view.state.tr.setSelection(TextSelection.near(this.view.state.doc.resolve(target + 1)));
    this.view.dispatch(tr);
  }

  selectionMarkdown(): string {
    const { state } = this.view;
    if (state.selection.empty) return this.markdown();
    const ctx = this.crepe.editor.ctx;
    const doc = ctx.get(schemaCtx).topNodeType.createAndFill(undefined, state.selection.content().content);
    return doc ? restoreCurrency(fixSerializedMarkdown(ctx.get(serializerCtx)(doc))) : "";
  }

  /** Pasting an image file stores it as an asset instead of embedding data. */
  private installImagePaste(root: HTMLElement, upload: (file: File) => Promise<string>) {
    root.addEventListener(
      "paste",
      (e) => {
        const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith("image/"));
        if (!file || this.view.editable === false) return;
        e.preventDefault();
        e.stopPropagation();
        void upload(file).then((src) => this.insertImage(src, file.name.replace(/\.[^.]+$/, "")));
      },
      { capture: true },
    );
  }

  // ---------- Find & replace over the ProseMirror document ----------

  readonly find: FindTarget = (() => {
    let matches: Match[] = [];
    let index = -1;
    let query = "";

    const collect = (doc: PMNode): Match[] => {
      if (!query) return [];
      const needle = query.toLocaleLowerCase();
      const found: Match[] = [];
      doc.descendants((node, pos) => {
        if (!node.isTextblock) return true;
        // Map characters of the block's text to document positions.
        let text = "";
        const positions: number[] = [];
        node.forEach((child, offset) => {
          const start = pos + 1 + offset;
          if (child.isText) {
            for (let i = 0; i < child.text!.length; i++) positions.push(start + i);
            text += child.text;
          } else {
            positions.push(start);
            text += "￼";
          }
        });
        const hay = text.toLocaleLowerCase();
        for (let at = hay.indexOf(needle); at !== -1; at = hay.indexOf(needle, at + needle.length)) {
          found.push({ from: positions[at], to: positions[at + needle.length - 1] + 1 });
        }
        return false;
      });
      return found;
    };

    const paint = () => {
      const highlights = (globalThis.CSS as { highlights?: Map<string, unknown> } | undefined)?.highlights;
      const HighlightCtor = (globalThis as { Highlight?: new (...r: Range[]) => unknown }).Highlight;
      const view = this.view;
      const toRange = (m: Match) => {
        try {
          const a = view.domAtPos(m.from);
          const b = view.domAtPos(m.to);
          const range = document.createRange();
          range.setStart(a.node, a.offset);
          range.setEnd(b.node, b.offset);
          return range;
        } catch {
          return null;
        }
      };
      const current = index >= 0 ? matches[index] : undefined;
      if (highlights && HighlightCtor) {
        const all = matches.map(toRange).filter((r): r is Range => r !== null);
        highlights.set("find-match", new HighlightCtor(...all));
        const cur = current && toRange(current);
        if (cur) highlights.set("find-current", new HighlightCtor(cur));
        else highlights.delete("find-current");
      }
      if (current) {
        const coords = view.coordsAtPos(current.from);
        const scroller = view.dom.closest(".pane") as HTMLElement | null;
        if (scroller) {
          const box = scroller.getBoundingClientRect();
          if (coords.top < box.top + 40 || coords.bottom > box.bottom - 40) {
            scroller.scrollTop += coords.top - box.top - box.height / 3;
          }
        }
      }
    };

    const refresh = () => {
      matches = collect(this.view.state.doc);
      if (index >= matches.length) index = matches.length - 1;
      paint();
    };

    return {
      setQuery: (q: string) => {
        query = q;
        matches = collect(this.view.state.doc);
        index = matches.length ? 0 : -1;
        paint();
        return matches.length;
      },
      current: () => index,
      next: () => {
        if (!matches.length) return;
        index = (index + 1) % matches.length;
        paint();
      },
      prev: () => {
        if (!matches.length) return;
        index = (index - 1 + matches.length) % matches.length;
        paint();
      },
      replaceCurrent: (text: string) => {
        const m = matches[index];
        if (!m || !this.view.editable) return;
        this.view.dispatch(this.view.state.tr.insertText(text, m.from, m.to));
        refresh();
      },
      replaceAll: (text: string) => {
        if (!matches.length || !this.view.editable) return 0;
        const tr = this.view.state.tr;
        for (const m of [...matches].reverse()) tr.insertText(text, m.from, m.to);
        const count = matches.length;
        this.view.dispatch(tr);
        refresh();
        return count;
      },
      clear: () => {
        query = "";
        matches = [];
        index = -1;
        const highlights = (globalThis.CSS as { highlights?: Map<string, unknown> } | undefined)?.highlights;
        highlights?.delete("find-match");
        highlights?.delete("find-current");
      },
    };
  })();
}

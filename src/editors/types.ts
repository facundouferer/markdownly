/** Find/replace contract shared by both editors and used by the find bar. */
export interface FindTarget {
  /** Sets the query, highlights every match and returns how many there are. */
  setQuery(query: string): number;
  /** Index of the current match (0-based), or -1. */
  current(): number;
  next(): void;
  prev(): void;
  replaceCurrent(text: string): void;
  replaceAll(text: string): number;
  clear(): void;
}

export interface EditorAdapter {
  readonly find: FindTarget;
  focus(): void;
  setReadonly(readonly: boolean): void;
  heading(level: number): void;
  bold(): void;
  italic(): void;
  link(): void;
  /** Inserts an image reference at the cursor. */
  insertImage(src: string, alt: string): void;
  /** Scrolls to the `index`-th heading (outline order), located at 1-based `line`. */
  revealHeading(index: number, line: number): void;
  /** Markdown of the current selection, or of the whole document when empty. */
  selectionMarkdown(): string;
}

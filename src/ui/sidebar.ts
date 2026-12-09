import type { SearchHit, TreeNode } from "../api";
import type { OutlineItem } from "../outline";
import { baseName, dirName, joinPath } from "../paths";
import { showMenu } from "./menu";

export type Tab = "files" | "outline" | "search";

export type SidebarHandlers = {
  openFile(path: string): void;
  openSearchHit(hit: SearchHit, query: string): void;
  revealHeading(index: number, item: OutlineItem): void;
  searchFolder(query: string): Promise<SearchHit[]>;
  create(dir: string, kind: "file" | "dir", name: string): Promise<void>;
  rename(path: string, newName: string): Promise<void>;
  move(path: string): Promise<void>;
  remove(path: string, isDir: boolean): Promise<void>;
  openFolder(): void;
  closeFolder(): void;
  newFile(): void;
};

const ICON_NEW_FILE = `<svg viewBox="0 0 24 24"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M9 15h6"/><path d="M12 18v-6"/></svg>`;
const ICON_CLOSE = `<svg viewBox="0 0 24 24"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`;
const ICON_NEW_DIR = `<svg viewBox="0 0 24 24"><path d="M12 10v6"/><path d="M9 13h6"/><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/></svg>`;

export class Sidebar {
  private tab: Tab = "files";
  private root: string | null = null;
  private nodes: TreeNode[] = [];
  private recents: string[] = [];
  private activePath: string | null = null;
  private outline: OutlineItem[] = [];
  /** Folders created this session that have no markdown yet (the tree hides those). */
  private readonly emptyDirs = new Set<string>();

  private readonly filesEl: HTMLElement;
  private readonly outlineEl: HTMLElement;
  private readonly searchEl: HTMLElement;
  private readonly searchInput: HTMLInputElement;
  private readonly searchResults: HTMLElement;
  private searchTimer: number | undefined;

  constructor(
    private readonly el: HTMLElement,
    private readonly h: SidebarHandlers,
  ) {
    el.innerHTML = `
      <div class="sidebar-tabs" role="tablist">
        <button role="tab" data-tab="files" title="Archivos">Archivos</button>
        <button role="tab" data-tab="outline" title="Esquema del documento">Esquema</button>
        <button role="tab" data-tab="search" title="Buscar en la carpeta (Ctrl/Cmd+Shift+F)">Buscar</button>
      </div>
      <div class="sidebar-panel" data-panel="files"></div>
      <div class="sidebar-panel" data-panel="outline"></div>
      <div class="sidebar-panel" data-panel="search">
        <input type="search" class="sidebar-search" placeholder="Buscar en la carpeta…" aria-label="Buscar en la carpeta" />
        <div class="search-results"></div>
      </div>`;
    this.filesEl = el.querySelector('[data-panel="files"]')!;
    this.outlineEl = el.querySelector('[data-panel="outline"]')!;
    this.searchEl = el.querySelector('[data-panel="search"]')!;
    this.searchInput = this.searchEl.querySelector("input")!;
    this.searchResults = this.searchEl.querySelector(".search-results")!;

    el.querySelectorAll<HTMLButtonElement>("[data-tab]").forEach((b) =>
      b.addEventListener("click", () => this.setTab(b.dataset.tab as Tab)),
    );
    this.searchInput.addEventListener("input", () => {
      clearTimeout(this.searchTimer);
      this.searchTimer = window.setTimeout(() => void this.runSearch(), 250);
    });
    this.searchInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") void this.runSearch();
    });
    this.filesEl.addEventListener("contextmenu", (e) => {
      if ((e.target as HTMLElement).closest(".tree-file, summary") || !this.root) return;
      e.preventDefault();
      this.showDirMenu(e, this.root);
    });
    this.setTab("files");
  }

  setTab(tab: Tab) {
    this.tab = tab;
    this.el.querySelectorAll<HTMLElement>("[data-tab]").forEach((b) =>
      b.setAttribute("aria-selected", String(b.dataset.tab === tab)),
    );
    this.el.querySelectorAll<HTMLElement>("[data-panel]").forEach((p) => (p.hidden = p.dataset.panel !== tab));
    if (tab === "search") this.searchInput.focus();
  }

  focusSearch() {
    this.setTab("search");
    this.searchInput.select();
  }

  setFolder(root: string | null, nodes: TreeNode[]) {
    if (root !== this.root) {
      this.emptyDirs.clear();
      this.searchResults.replaceChildren(); // results belong to the previous folder
    }
    this.root = root;
    this.nodes = nodes;
    this.renderFiles();
  }

  setRecents(recents: string[]) {
    this.recents = recents;
    if (!this.root) this.renderFiles();
  }

  setActive(path: string | null) {
    this.activePath = path;
    this.filesEl.querySelectorAll<HTMLElement>(".tree-file").forEach((el) =>
      el.classList.toggle("active", el.dataset.path === path),
    );
  }

  setOutline(items: OutlineItem[]) {
    const same =
      items.length === this.outline.length &&
      items.every((it, i) => it.text === this.outline[i].text && it.level === this.outline[i].level && it.line === this.outline[i].line);
    this.outline = items;
    if (!same) this.renderOutline();
  }

  /** Every markdown file in the open folder, for quick open. */
  allFiles(): string[] {
    const out: string[] = [];
    const walk = (nodes: TreeNode[]) => nodes.forEach((n) => (n.is_dir ? walk(n.children) : out.push(n.path)));
    walk(this.nodes);
    return out;
  }

  /** Starts creating an entry inside `dir` (defaults to the folder root). */
  startCreate(kind: "file" | "dir", dir = this.root) {
    if (!dir) return;
    this.setTab("files");
    const container = dir === this.root ? this.filesEl.querySelector(".tree")! : this.findDirElement(dir);
    if (!container) return;
    if (container instanceof HTMLDetailsElement) container.open = true;
    const row = document.createElement("div");
    row.className = "tree-input-row";
    const anchor = container instanceof HTMLDetailsElement ? container.querySelector("summary")! : null;
    if (anchor) anchor.after(row);
    else container.prepend(row);
    this.inlineInput(row, kind === "file" ? "nuevo.md" : "nueva-carpeta", async (name) => {
      await this.h.create(dir, kind, name);
      if (kind === "dir") this.emptyDirs.add(joinPath(dir, name));
    });
  }

  // ---------- Files tab ----------

  private renderFiles() {
    this.filesEl.replaceChildren();
    if (!this.root) {
      const create = document.createElement("button");
      create.className = "text-btn wide";
      create.textContent = "Nuevo archivo…";
      create.addEventListener("click", () => this.h.newFile());
      const open = document.createElement("button");
      open.className = "text-btn wide";
      open.textContent = "Abrir carpeta…";
      open.addEventListener("click", () => this.h.openFolder());
      this.filesEl.append(create, open);
      if (this.recents.length) {
        const title = document.createElement("div");
        title.className = "sidebar-title";
        title.textContent = "Recientes";
        this.filesEl.append(title, ...this.recents.map((p) => this.fileButton(baseName(p), p, p)));
      }
      return;
    }

    const header = document.createElement("div");
    header.className = "sidebar-header";
    header.innerHTML = `<span class="sidebar-title"></span>
      <button class="icon-btn small" data-new="file" title="Nuevo archivo" aria-label="Nuevo archivo">${ICON_NEW_FILE}</button>
      <button class="icon-btn small" data-new="dir" title="Nueva carpeta" aria-label="Nueva carpeta">${ICON_NEW_DIR}</button>
      <button class="icon-btn small" data-act="close-folder" title="Cerrar carpeta" aria-label="Cerrar carpeta">${ICON_CLOSE}</button>`;
    header.querySelector<HTMLButtonElement>("[data-act=close-folder]")!.addEventListener("click", () => this.h.closeFolder());
    const title = header.querySelector(".sidebar-title") as HTMLElement;
    title.textContent = baseName(this.root);
    title.title = this.root;
    header.querySelectorAll<HTMLButtonElement>("[data-new]").forEach((b) =>
      b.addEventListener("click", () => this.startCreate(b.dataset.new as "file" | "dir")),
    );

    const tree = document.createElement("nav");
    tree.className = "tree";
    tree.append(...this.withEmptyDirs(this.nodes, this.root).map((n) => this.renderNode(n)));
    if (!tree.children.length) {
      const empty = document.createElement("p");
      empty.className = "muted";
      empty.textContent = "No hay archivos markdown. Clic derecho para crear uno.";
      tree.append(empty);
    }
    this.filesEl.append(header, tree);
    this.setActive(this.activePath);
  }

  private withEmptyDirs(nodes: TreeNode[], dir: string): TreeNode[] {
    const extra = [...this.emptyDirs]
      .filter((p) => dirName(p) === dir && !nodes.some((n) => n.path === p))
      .map((p) => ({ name: baseName(p), path: p, is_dir: true, children: [] }));
    const dirs = [...nodes.filter((n) => n.is_dir), ...extra].sort((a, b) => a.name.localeCompare(b.name));
    return [...dirs, ...nodes.filter((n) => !n.is_dir)];
  }

  private renderNode(node: TreeNode): HTMLElement {
    if (!node.is_dir) return this.fileButton(node.name, node.path, node.path);
    const details = document.createElement("details");
    details.open = true;
    details.dataset.path = node.path;
    const summary = document.createElement("summary");
    summary.textContent = node.name;
    summary.title = node.path;
    summary.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.showDirMenu(e, node.path, summary);
    });
    details.append(summary, ...this.withEmptyDirs(node.children, node.path).map((n) => this.renderNode(n)));
    return details;
  }

  private fileButton(label: string, path: string, title: string): HTMLElement {
    const btn = document.createElement("button");
    btn.className = "tree-file";
    btn.textContent = label;
    btn.dataset.path = path;
    btn.title = title;
    btn.addEventListener("click", () => this.h.openFile(path));
    btn.addEventListener("contextmenu", (e) => {
      if (!this.root) return;
      e.preventDefault();
      e.stopPropagation();
      showMenu({ x: e.clientX, y: e.clientY }, [
        { label: "Abrir", action: () => this.h.openFile(path) },
        "separator",
        { label: "Renombrar", shortcut: "F2", action: () => this.startRename(btn, path) },
        { label: "Mover a…", action: () => void this.h.move(path) },
        { label: "Mover a la papelera", action: () => void this.h.remove(path, false) },
      ]);
    });
    btn.addEventListener("keydown", (e) => {
      if (e.key === "F2" && this.root) this.startRename(btn, path);
    });
    return btn;
  }

  private showDirMenu(e: MouseEvent, dir: string, summary?: HTMLElement) {
    const isRoot = dir === this.root;
    showMenu({ x: e.clientX, y: e.clientY }, [
      { label: "Nuevo archivo", action: () => this.startCreate("file", dir) },
      { label: "Nueva carpeta", action: () => this.startCreate("dir", dir) },
      ...(isRoot || !summary
        ? []
        : (["separator",
            { label: "Renombrar", action: () => this.startRename(summary, dir) },
            { label: "Mover a…", action: () => void this.h.move(dir) },
            { label: "Mover a la papelera", action: () => void this.h.remove(dir, true) },
          ] as const)),
    ]);
  }

  private startRename(labelEl: HTMLElement, path: string) {
    const row = document.createElement("div");
    row.className = "tree-input-row";
    labelEl.hidden = true;
    labelEl.after(row);
    this.inlineInput(
      row,
      baseName(path),
      (name) => this.h.rename(path, name),
      () => (labelEl.hidden = false),
    );
  }

  /** Inline name editor: Enter confirms, Escape or blur cancels. */
  private inlineInput(row: HTMLElement, initial: string, commit: (name: string) => Promise<void>, onDone?: () => void) {
    const input = document.createElement("input");
    input.className = "tree-input";
    input.value = initial;
    row.append(input);
    input.focus();
    const dot = initial.lastIndexOf(".");
    input.setSelectionRange(0, dot > 0 ? dot : initial.length);

    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      row.remove();
      onDone?.();
    };
    input.addEventListener("keydown", async (e) => {
      e.stopPropagation();
      if (e.key === "Escape") finish();
      if (e.key !== "Enter") return;
      const name = input.value.trim();
      if (!name || /[\\/]/.test(name)) {
        input.classList.add("invalid");
        return;
      }
      done = true;
      try {
        await commit(name);
        row.remove();
        onDone?.();
      } catch {
        done = false;
        input.classList.add("invalid");
        input.focus();
      }
    });
    input.addEventListener("blur", () => setTimeout(finish, 100));
  }

  private findDirElement(dir: string): HTMLElement | null {
    return [...this.filesEl.querySelectorAll<HTMLElement>("details")].find((d) => d.dataset.path === dir) ?? null;
  }

  // ---------- Outline tab ----------

  private renderOutline() {
    this.outlineEl.replaceChildren();
    if (!this.outline.length) {
      const p = document.createElement("p");
      p.className = "muted";
      p.textContent = "El documento no tiene títulos.";
      this.outlineEl.append(p);
      return;
    }
    const minLevel = Math.min(...this.outline.map((i) => i.level));
    this.outline.forEach((item, index) => {
      const btn = document.createElement("button");
      btn.className = "outline-item";
      btn.style.paddingLeft = `${8 + (item.level - minLevel) * 14}px`;
      btn.dataset.level = String(item.level);
      btn.textContent = item.text || "(sin título)";
      btn.title = item.text;
      btn.addEventListener("click", () => this.h.revealHeading(index, item));
      this.outlineEl.append(btn);
    });
  }

  // ---------- Search tab ----------

  private async runSearch() {
    const query = this.searchInput.value;
    if (!this.root) {
      this.searchResults.innerHTML = `<p class="muted">Abrí una carpeta para buscar.</p>`;
      return;
    }
    if (!query.trim()) {
      this.searchResults.replaceChildren();
      return;
    }
    let hits: SearchHit[];
    try {
      hits = await this.h.searchFolder(query);
    } catch (err) {
      this.searchResults.textContent = String(err);
      return;
    }
    if (query !== this.searchInput.value) return; // stale
    this.searchResults.replaceChildren();
    if (!hits.length) {
      this.searchResults.innerHTML = `<p class="muted">Sin resultados.</p>`;
      return;
    }
    const summary = document.createElement("p");
    summary.className = "muted";
    const files = new Set(hits.map((h) => h.path)).size;
    summary.textContent = `${hits.length} resultado${hits.length === 1 ? "" : "s"} en ${files} archivo${files === 1 ? "" : "s"}`;
    this.searchResults.append(summary);

    let currentFile = "";
    for (const hit of hits) {
      if (hit.path !== currentFile) {
        currentFile = hit.path;
        const fileTitle = document.createElement("div");
        fileTitle.className = "search-file";
        fileTitle.textContent = baseName(hit.path);
        fileTitle.title = hit.path;
        this.searchResults.append(fileTitle);
      }
      const btn = document.createElement("button");
      btn.className = "search-hit";
      btn.innerHTML = `<span class="line"></span><span class="text"></span>`;
      btn.children[0].textContent = String(hit.line);
      btn.children[1].textContent = hit.text;
      btn.addEventListener("click", () => this.h.openSearchHit(hit, query));
      this.searchResults.append(btn);
    }
  }
}


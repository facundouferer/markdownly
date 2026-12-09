import "@milkdown/crepe/theme/common/style.css";
import "@milkdown/crepe/theme/classic.css";
import "./styles.css";

import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { ask, message, open, save as saveDialog } from "@tauri-apps/plugin-dialog";
import { api, errorText, type SearchHit } from "./api";
import { CodeEditor } from "./editors/code";
import { DesignEditor } from "./editors/design";
import type { EditorAdapter } from "./editors/types";
import { copyRichText, renderForExport, standaloneDocument } from "./export";
import { joinFrontMatter, splitFrontMatter } from "./frontmatter";
import { extractOutline } from "./outline";
import {
  baseName,
  dirName,
  isExternalUrl,
  isImagePath,
  isMarkdownPath,
  imageFileName,
  joinPath,
  pushRecent,
  resolveRelative,
} from "./paths";
import { DEFAULT_MARGINS, FONT_SCALE, LINE_WIDTHS, MARGIN_MAX_MM, clampScale, marginsCss, parseSettings, type Margins, type Settings } from "./settings";
import { saveDecision } from "./savepolicy";
import { countStats } from "./stats";
import { THEME_CHOICES, parseThemeChoice, resolveTheme, type ThemeChoice } from "./themes";
import { FindBar } from "./ui/findbar";
import { showMenu } from "./ui/menu";
import { QuickOpen } from "./ui/palette";
import { Sidebar } from "./ui/sidebar";

type Mode = "design" | "code";

const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T;
const designEl = $<HTMLElement>("#design");
const fileLabel = $<HTMLElement>("#file-label");
const saveBtn = $<HTMLButtonElement>("#save");
const toggleBtn = $<HTMLButtonElement>("#toggle-mode");
const readonlyBtn = $<HTMLButtonElement>("#readonly");
const statsEl = $<HTMLElement>("#status-stats");
const messageEl = $<HTMLElement>("#status-message");
const appWindow = getCurrentWindow();

const WELCOME =
  "# Bienvenido a Markdownly\n\nAbrí una **carpeta** o un **archivo** markdown para empezar. " +
  "Podés escribir directamente acá; el botón **</>** de arriba a la derecha muestra el markdown.\n\n" +
  "| Atajo | Acción |\n| --- | --- |\n| Ctrl/Cmd+N | Nuevo archivo |\n| Ctrl/Cmd+S | Guardar |\n| Ctrl/Cmd+O | Abrir archivo |\n" +
  "| Ctrl/Cmd+P | Apertura rápida |\n| Ctrl/Cmd+Shift+O | Abrir carpeta |\n| Ctrl/Cmd+E | Alternar Diseño / Código |\n" +
  "| Ctrl/Cmd+F | Buscar y reemplazar |\n| Ctrl/Cmd+Shift+F | Buscar en la carpeta |\n| F11 | Modo sin distracciones |\n";

const state = {
  mode: "design" as Mode,
  path: null as string | null,
  /** Exact file content on disk (or the welcome text). */
  savedContent: WELCOME,
  /** Front matter is hidden from the design editor and kept verbatim. */
  frontMatter: "",
  /** Last known modification time of the open file (ms). */
  mtime: null as number | null,
  readOnly: false,
  root: null as string | null,
  recents: JSON.parse(localStorage.getItem("recentFiles") ?? "[]") as string[],
};

let settings: Settings = parseSettings(localStorage.getItem("settings"));

function flash(text: string, ms = 4000) {
  messageEl.textContent = text;
  const current = text;
  setTimeout(() => {
    if (messageEl.textContent === current) messageEl.textContent = "";
  }, ms);
}

async function showError(text: string) {
  await message(text, { title: "Markdownly", kind: "error" });
}

// ---------- Theme ----------

const darkQuery = window.matchMedia("(prefers-color-scheme: dark)");
const themeSelect = $<HTMLSelectElement>("#theme-select");
let themeChoice: ThemeChoice = parseThemeChoice(localStorage.getItem("theme"));
let isDark = false;

function applyTheme() {
  const { id, dark } = resolveTheme(themeChoice, darkQuery.matches);
  document.documentElement.dataset.theme = id;
  isDark = dark;
}

themeSelect.append(...THEME_CHOICES.map(({ id, label }) => new Option(label, id, false, id === themeChoice)));
applyTheme();

// ---------- Mermaid (neutral colors taken from the active theme) ----------

type Mermaid = typeof import("mermaid").default;
let mermaidReady: Promise<Mermaid> | null = null;
let mermaidSeq = 0;

function loadMermaid(): Promise<Mermaid> {
  mermaidReady ??= import("mermaid").then(({ default: m }) => {
    const css = getComputedStyle(document.documentElement);
    const v = (name: string) => css.getPropertyValue(name).trim();
    m.initialize({
      startOnLoad: false,
      securityLevel: "strict",
      theme: "base",
      themeVariables: {
        darkMode: isDark,
        background: v("--bg"),
        primaryColor: v("--bg-soft"),
        primaryTextColor: v("--fg"),
        primaryBorderColor: v("--fg-muted"),
        secondaryColor: v("--bg-soft"),
        tertiaryColor: v("--bg"),
        lineColor: v("--fg-muted"),
        textColor: v("--fg"),
        fontFamily: "inherit",
      },
    });
    return m;
  });
  return mermaidReady;
}

async function mermaidSvg(source: string): Promise<string> {
  const m = await loadMermaid();
  const { svg } = await m.render(`mermaid-${++mermaidSeq}`, source);
  return svg;
}

function renderCodePreview(language: string, content: string, apply: (v: null | string | HTMLElement) => void) {
  if (language.toLowerCase() !== "mermaid" || !content.trim()) return null;
  mermaidSvg(content)
    .then((svg) => {
      const div = document.createElement("div");
      div.className = "mermaid-preview";
      div.innerHTML = svg;
      apply(div);
    })
    .catch((err) => {
      const div = document.createElement("div");
      div.className = "mermaid-error";
      div.textContent = `Diagrama inválido: ${err?.message ?? err}`;
      apply(div);
    });
  return undefined;
}

// ---------- Images ----------

async function resolveImage(src: string): Promise<string> {
  if (!src || isExternalUrl(src) || !state.path) return src;
  try {
    return await api.readImageDataUrl(resolveRelative(state.path, src));
  } catch {
    return src;
  }
}

async function uploadImage(file: File): Promise<string> {
  if (!state.path) {
    await showError("Guardá o abrí un archivo antes de agregar imágenes: se copian a la carpeta assets/ junto al documento.");
    throw new Error("sin archivo");
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  return api.saveAsset(state.path, imageFileName(file.name, file.type), bytes);
}

// ---------- Editors ----------

let design: DesignEditor | null = null;
let mounting: Promise<void> = Promise.resolve();

const code = new CodeEditor({
  parent: $<HTMLElement>("#code"),
  dark: isDark,
  onChange: () => onDocumentChanged(),
  onSave: () => void save(),
  uploadImage,
});

function activeEditor(): EditorAdapter {
  return state.mode === "code" || !design ? code : design;
}

async function mountDesign(body: string, baseline: "fresh" | "dirty") {
  const run = async () => {
    const scroll = designEl.scrollTop;
    if (design) await design.destroy();
    design = await DesignEditor.create({
      root: designEl,
      body,
      dark: isDark,
      readonly: state.readOnly,
      onChange: () => onDocumentChanged(),
      renderPreview: renderCodePreview,
      resolveImage,
      uploadImage,
    });
    if (baseline === "fresh") design.markClean();
    designEl.scrollTop = scroll;
    refreshDocumentUI();
  };
  mounting = mounting.then(run, run);
  return mounting;
}

// ---------- Document state ----------

function isDirty(): boolean {
  if (state.mode === "code") return code.text() !== state.savedContent;
  if (!design) return false;
  return design.isModified();
}

/** The full document as it would be written to disk right now. */
function currentMarkdown(): string {
  if (state.mode === "code") return code.text();
  if (!isDirty()) return state.savedContent; // untouched: keep the original bytes
  return joinFrontMatter(state.frontMatter, design!.markdown());
}

let changeTimer: number | undefined;
let autosaveTimer: number | undefined;
function onDocumentChanged() {
  clearTimeout(changeTimer);
  changeTimer = window.setTimeout(refreshDocumentUI, 150);
  clearTimeout(autosaveTimer);
  if (settings.autosave) autosaveTimer = window.setTimeout(() => void save({ auto: true }), 1000);
}

let statsTimer: number | undefined;
function refreshDocumentUI() {
  const dirty = state.path !== null && isDirty();
  saveBtn.disabled = !dirty || state.readOnly;
  const name = state.path ? baseName(state.path) : "Sin archivo";
  fileLabel.textContent = (dirty ? "● " : "") + name + (state.readOnly ? " (solo lectura)" : "");
  fileLabel.title = state.path ?? "";
  void appWindow.setTitle(state.path ? `${dirty ? "● " : ""}${name} — Markdownly` : "Markdownly");

  clearTimeout(statsTimer);
  statsTimer = window.setTimeout(() => {
    // Serializes the document: debounced, as it is the costly part on big files.
    const text = currentMarkdown();
    const { words, chars, readingMinutes } = countStats(text);
    statsEl.textContent = `${words.toLocaleString("es")} palabras · ${chars.toLocaleString("es")} caracteres · ${readingMinutes} min de lectura`;
    sidebar.setOutline(extractOutline(text));
    if (findBar.isOpen) findBar.search();
  }, 500);
}

async function setMode(mode: Mode) {
  if (mode === state.mode) return;
  await mounting;
  const text = currentMarkdown();
  const dirty = isDirty();
  state.mode = mode;
  document.body.dataset.mode = mode;
  const label = mode === "design" ? "Ver código" : "Ver diseño";
  toggleBtn.title = `${label} (Ctrl/Cmd+E)`;
  toggleBtn.setAttribute("aria-label", label);

  if (mode === "code") {
    code.load(text);
    code.focus();
  } else {
    const { frontMatter, body } = splitFrontMatter(text);
    state.frontMatter = frontMatter;
    await mountDesign(body, dirty ? "dirty" : "fresh");
  }
  if (findBar.isOpen) findBar.search();
  refreshDocumentUI();
}

async function loadDocument(text: string) {
  state.savedContent = text;
  if (state.mode === "code") {
    code.load(text);
    code.view.scrollDOM.scrollTop = 0;
  } else {
    const { frontMatter, body } = splitFrontMatter(text);
    state.frontMatter = frontMatter;
    designEl.scrollTop = 0;
    await mountDesign(body, "fresh");
    designEl.scrollTop = 0;
  }
  refreshDocumentUI();
}

function setReadOnly(readOnly: boolean) {
  state.readOnly = readOnly;
  document.body.classList.toggle("read-only", readOnly);
  readonlyBtn.setAttribute("aria-pressed", String(readOnly));
  readonlyBtn.title = readOnly ? "Salir del modo lectura" : "Modo lectura";
  code.setReadonly(readOnly);
  design?.setReadonly(readOnly);
  refreshDocumentUI();
}

// ---------- Files ----------

/** Open confirmation dialogs; autosave waits while the user is deciding. */
let openDialogs = 0;
async function confirm(text: string): Promise<boolean> {
  clearTimeout(autosaveTimer);
  openDialogs++;
  try {
    return await ask(text, { title: "Markdownly", kind: "warning" });
  } finally {
    openDialogs--;
  }
}

async function confirmDiscard(): Promise<boolean> {
  clearTimeout(autosaveTimer);
  if (!state.path || !isDirty()) return true;
  return confirm("Hay cambios sin guardar. ¿Descartarlos?");
}

function rememberRecent(path: string) {
  state.recents = pushRecent(state.recents, path);
  localStorage.setItem("recentFiles", JSON.stringify(state.recents));
  sidebar.setRecents(state.recents);
}

async function openFile(path: string, opts: { force?: boolean; confirmed?: boolean } = {}): Promise<boolean> {
  if (!opts.force && path === state.path) return true;
  if (!opts.confirmed && !(await confirmDiscard())) return false;
  try {
    const text = await api.readFile(path);
    state.path = path;
    state.mtime = await api.fileMtime(path);
    findBar.close();
    await loadDocument(text);
    sidebar.setActive(path);
    rememberRecent(path);
    return true;
  } catch (err) {
    state.recents = state.recents.filter((p) => p !== path);
    localStorage.setItem("recentFiles", JSON.stringify(state.recents));
    sidebar.setRecents(state.recents);
    await showError(`No se pudo abrir ${path}\n${errorText(err)}`);
    return false;
  }
}

async function save(opts: { auto?: boolean } = {}) {
  clearTimeout(autosaveTimer);
  if (!state.path || state.readOnly || (opts.auto && openDialogs > 0)) return;
  await mounting;
  if (!isDirty()) return;
  const path = state.path;
  // Snapshot before writing: keystrokes typed during the write stay unsaved.
  const snapshot = state.mode === "design" && design ? design.snapshot() : null;
  const text = currentMarkdown();
  try {
    const decision = saveDecision({ onDisk: await api.fileMtime(path), known: state.mtime, auto: !!opts.auto });
    if (decision === "skip") {
      flash("Autoguardado en pausa: el archivo cambió en disco.", 6000);
      return;
    }
    if (decision === "ask" && !(await confirm("El archivo cambió en disco desde que lo abriste. ¿Sobrescribirlo con tu versión?"))) return;
    if (path !== state.path) return;
    state.mtime = await api.writeFile(path, text);
    state.savedContent = text;
    if (snapshot && design) design.markClean(snapshot);
    refreshDocumentUI();
    flash("Guardado");
  } catch (err) {
    await showError(`No se pudo guardar\n${errorText(err)}`);
  }
}

async function pickFile() {
  const selected = await open({
    multiple: false,
    defaultPath: state.root ?? undefined,
    filters: [{ name: "Markdown", extensions: ["md", "markdown", "mdx", "mdown", "mkd"] }],
  });
  if (typeof selected === "string") await openFile(selected);
}

async function pickFolder() {
  const selected = await open({ directory: true, multiple: false });
  if (typeof selected === "string") await loadFolder(selected);
}

async function loadFolder(root: string): Promise<boolean> {
  try {
    const nodes = await api.listMarkdownTree(root);
    state.root = root;
    localStorage.setItem("lastFolder", root);
    sidebar.setFolder(root, nodes);
    sidebar.setActive(state.path);
    return true;
  } catch (err) {
    if (localStorage.getItem("lastFolder") === root) localStorage.removeItem("lastFolder");
    await showError(`No se pudo leer la carpeta\n${errorText(err)}`);
    return false;
  }
}

/** Closes the open folder; the open document (if any) stays open. */
function closeFolder() {
  state.root = null;
  localStorage.removeItem("lastFolder");
  sidebar.setFolder(null, []);
}

async function refreshTree() {
  if (!state.root) return;
  try {
    sidebar.setFolder(state.root, await api.listMarkdownTree(state.root));
  } catch {
    /* folder vanished: keep the old tree */
  }
}

async function newFile() {
  if (state.root) {
    setSidebarVisible(true);
    return sidebar.startCreate("file");
  }
  if (!(await confirmDiscard())) return;
  const path = await saveDialog({
    title: "Nuevo archivo",
    defaultPath: "nuevo.md",
    filters: [{ name: "Markdown", extensions: ["md"] }],
  });
  if (!path) return;
  try {
    await api.createFile(path); // never truncates an existing file
  } catch {
    /* it already exists: just open it */
  }
  await openFile(path, { confirmed: true });
}

/** Paths that were renamed/moved: keep the open document pointing at them. */
function followMove(from: string, to: string) {
  const moved = (p: string) => (isInside(p, from) ? to + p.slice(from.length) : p);
  setRecents(state.recents.map(moved));
  if (!state.path || !isInside(state.path, from)) return;
  state.path = moved(state.path);
  sidebar.setActive(state.path);
  refreshDocumentUI();
}

/** True when `path` is `dir` itself or lies inside it. */
function isInside(path: string | null, dir: string): boolean {
  return !!path && (path === dir || path.startsWith(dir + "/") || path.startsWith(dir + "\\"));
}

function setRecents(recents: string[]) {
  state.recents = recents;
  localStorage.setItem("recentFiles", JSON.stringify(recents));
  sidebar.setRecents(recents);
}

const sidebar = new Sidebar($<HTMLElement>("#sidebar"), {
  openFile: (path) => void openFile(path),
  openFolder: () => void pickFolder(),
  closeFolder: () => closeFolder(),
  newFile: () => void newFile(),
  searchFolder: (query) => api.searchFolder(state.root!, query),
  openSearchHit: (hit: SearchHit, query: string) => void openSearchHit(hit, query),
  revealHeading: (index, item) => activeEditor().revealHeading(index, item.line),
  create: async (dir, kind, name) => {
    const finalName = kind === "file" && !isMarkdownPath(name) ? `${name}.md` : name;
    const path = joinPath(dir, finalName);
    try {
      if (kind === "file") await api.createFile(path);
      else await api.createDir(path);
    } catch (err) {
      flash(errorText(err));
      throw err;
    }
    await refreshTree();
    if (kind === "file") await openFile(path);
  },
  rename: async (path, newName) => {
    const to = joinPath(dirName(path), newName);
    if (to === path) return;
    try {
      await api.renamePath(path, to);
    } catch (err) {
      flash(errorText(err));
      throw err;
    }
    followMove(path, to);
    await refreshTree();
  },
  move: async (path) => {
    const dest = await open({ directory: true, multiple: false, defaultPath: state.root ?? undefined, title: `Mover ${baseName(path)} a…` });
    if (typeof dest !== "string") return;
    const to = joinPath(dest, baseName(path));
    try {
      await api.renamePath(path, to);
      followMove(path, to);
      await refreshTree();
    } catch (err) {
      await showError(errorText(err));
    }
  },
  remove: async (path, isDir) => {
    const openInside = isInside(state.path, path);
    const unsaved = openInside && isDirty() ? " El documento abierto tiene cambios sin guardar que se perderán." : "";
    if (!(await confirm(`¿Mover "${baseName(path)}"${isDir ? " y todo su contenido" : ""} a la papelera?${unsaved}`))) return;
    try {
      await api.trashPath(path);
    } catch (err) {
      await showError(errorText(err));
      return;
    }
    if (openInside) {
      state.path = null;
      state.mtime = null;
      await loadDocument(WELCOME);
    }
    setRecents(state.recents.filter((p) => !isInside(p, path)));
    await refreshTree();
  },
});
sidebar.setRecents(state.recents);

async function openSearchHit(hit: SearchHit, query: string) {
  if (!(await openFile(hit.path))) return;
  if (state.mode === "code") code.goToLine(hit.line);
  else findBar.open(query);
}

// ---------- External changes (polling the open file) ----------

let checkingDisk = false;
setInterval(async () => {
  if (!state.path || checkingDisk || document.hidden) return;
  checkingDisk = true;
  const path = state.path;
  try {
    const mtime = await api.fileMtime(path);
    if (path !== state.path) return;
    if (mtime === null) {
      if (state.mtime !== null) flash("El archivo fue eliminado o movido fuera de Markdownly.", 8000);
      state.mtime = null;
      return;
    }
    if (mtime === state.mtime) return;
    const text = await api.readFile(path);
    // Only remember the new mtime once the content was read: a failed read is retried.
    if (text === state.savedContent || path !== state.path) {
      if (path === state.path) state.mtime = mtime;
      return;
    }
    if (!isDirty()) {
      state.mtime = mtime;
      await loadDocument(text);
      flash("El archivo cambió en disco y se recargó.");
      return;
    }
    // While asking, state.mtime keeps the old value, so a save asks before overwriting.
    const reload = await confirm("El archivo cambió en disco. ¿Recargarlo y perder tus cambios?");
    if (path !== state.path) return;
    state.mtime = mtime;
    if (reload) await loadDocument(text);
  } catch {
    /* transient read errors: try again on the next tick */
  } finally {
    checkingDisk = false;
  }
}, 1000);

// ---------- Opening from the OS (double click, second instance, drag & drop) ----------

const handledPaths = new Set<string>();
async function openExternalPaths(paths: string[]) {
  const fresh = paths.filter((p) => !handledPaths.has(p));
  fresh.forEach((p) => handledPaths.add(p));
  setTimeout(() => fresh.forEach((p) => handledPaths.delete(p)), 2000);
  const md = fresh.find(isMarkdownPath);
  if (md) await openFile(md);
}

void listen<string[]>("open-paths", (e) => void openExternalPaths(e.payload));

void getCurrentWebview().onDragDropEvent(async (event) => {
  if (event.payload.type !== "drop") return;
  const paths = event.payload.paths;
  const images = paths.filter(isImagePath);
  const markdown = paths.find(isMarkdownPath);
  if (markdown) {
    await openFile(markdown);
    return;
  }
  if (images.length) {
    if (!state.path) return showError("Abrí un archivo antes de agregar imágenes.");
    if (state.readOnly) return;
    for (const image of images) {
      try {
        const rel = await api.copyAsset(state.path, image);
        activeEditor().insertImage(rel, baseName(image).replace(/\.[^.]+$/, ""));
      } catch (err) {
        await showError(errorText(err));
      }
    }
    return;
  }
  if (paths.length === 1) {
    // A folder (or anything else): try it as a folder.
    try {
      await api.listMarkdownTree(paths[0]);
      await loadFolder(paths[0]);
    } catch {
      flash("Solo se pueden abrir archivos markdown, carpetas o imágenes.");
    }
  }
});

// ---------- Find, quick open ----------

const findBar = new FindBar($<HTMLElement>("#workspace"), () => activeEditor().find, () => !state.readOnly && !!state.path);
const quickOpen = new QuickOpen((path) => void openFile(path));

function openQuickOpen() {
  const files = sidebar.allFiles();
  const rel = (p: string) => (state.root && p.startsWith(state.root) ? p.slice(state.root.length + 1) : p);
  const entries = [
    ...state.recents.filter((p) => !files.includes(p)).map((p) => ({ path: p, hint: p })),
    ...files.map((p) => ({ path: p, hint: rel(p) })),
  ];
  // Recents in the folder first, then the rest of the folder.
  entries.sort((a, b) => rank(a.path) - rank(b.path));
  quickOpen.open(entries);
  function rank(p: string) {
    const i = state.recents.indexOf(p);
    return i === -1 ? state.recents.length : i;
  }
}

// ---------- Export ----------

async function exportHtml() {
  try {
    const md = currentMarkdown();
    const title = state.path ? baseName(state.path).replace(/\.[^.]+$/, "") : "documento";
    const html = standaloneDocument(title, await renderForExport(md, state.path, mermaidSvg));
    const target = await saveDialog({
      title: "Exportar HTML",
      defaultPath: state.path ? state.path.replace(/\.[^.\\/]+$/, ".html") : `${title}.html`,
      filters: [{ name: "HTML", extensions: ["html"] }],
    });
    if (!target) return;
    await api.writeFile(target, html);
    flash(`Exportado: ${baseName(target)}`);
  } catch (err) {
    await showError(`No se pudo exportar\n${errorText(err)}`);
  }
}

async function copyAsHtml() {
  try {
    const html = await renderForExport(activeEditor().selectionMarkdown(), state.path, mermaidSvg);
    flash(copyRichText(html) ? "Copiado como HTML" : "No se pudo copiar");
  } catch (err) {
    await showError(errorText(err));
  }
}

/** Shows the printable document (design mode, print styles) while `run` prints it. */
async function withPrintableDocument(run: () => Promise<void>) {
  const previous = state.mode;
  if (previous === "code") await setMode("design");
  document.body.classList.add("printing");
  try {
    await new Promise((r) => setTimeout(r, 300)); // let diagrams and images settle
    await run();
  } finally {
    setTimeout(() => {
      document.body.classList.remove("printing");
      if (previous === "code") void setMode("code");
    }, 500);
  }
}

const isUnsupported = (err: unknown) => errorText(err) === "unsupported";

async function printDocument() {
  await withPrintableDocument(async () => {
    try {
      await api.printPage(settings.margins);
    } catch (err) {
      if (isUnsupported(err)) window.print(); // margins come from the @page rule
      else if (errorText(err) !== "cancelled") await showError(`No se pudo imprimir\n${errorText(err)}`);
    }
  });
}

async function exportPdf() {
  const title = state.path ? baseName(state.path).replace(/\.[^.]+$/, "") : "documento";
  const target = await saveDialog({
    title: "Exportar PDF",
    defaultPath: state.path ? state.path.replace(/\.[^.\\/]+$/, ".pdf") : `${title}.pdf`,
    filters: [{ name: "PDF", extensions: ["pdf"] }],
  });
  if (!target) return;
  await withPrintableDocument(async () => {
    try {
      await api.exportPdf(target, settings.margins);
      flash(`Exportado: ${baseName(target)}`);
    } catch (err) {
      if (isUnsupported(err)) {
        flash("Elegí «Imprimir a archivo» (PDF) en el diálogo de impresión.", 6000);
        window.print();
      } else {
        await showError(`No se pudo exportar el PDF\n${errorText(err)}`);
      }
    }
  });
}

$<HTMLButtonElement>("#export").addEventListener("click", (e) =>
  showMenu(e.currentTarget as HTMLElement, [
    { label: "Exportar PDF…", action: () => void exportPdf() },
    { label: "Imprimir…", shortcut: "Ctrl/Cmd+Shift+P", action: () => void printDocument() },
    { label: "Exportar HTML…", action: () => void exportHtml() },
    { label: "Copiar como HTML", shortcut: "Ctrl/Cmd+Shift+C", action: () => void copyAsHtml() },
  ]),
);

// ---------- Settings, zoom, focus mode ----------

const settingsPanel = $<HTMLElement>("#settings-panel");
const lineWidthSelect = $<HTMLSelectElement>("#set-line-width");
const autosaveBox = $<HTMLInputElement>("#set-autosave");
lineWidthSelect.append(...LINE_WIDTHS.map((w) => new Option(w.label, w.id)));
const marginInputs = [...document.querySelectorAll<HTMLInputElement>("#set-margins input[data-side]")];
/** `@page` rule with the configured margins (used by window.print). */
const pageStyle = document.head.appendChild(document.createElement("style"));

function applySettings() {
  const width = LINE_WIDTHS.find((w) => w.id === settings.lineWidth)!;
  document.documentElement.style.setProperty("--doc-width", width.css);
  document.documentElement.style.setProperty("--doc-scale", String(settings.fontScale));
  lineWidthSelect.value = settings.lineWidth;
  autosaveBox.checked = settings.autosave;
  marginInputs.forEach((input) => (input.value = String(settings.margins[input.dataset.side as keyof Margins])));
  pageStyle.textContent = marginsCss(settings.margins);
  $<HTMLOutputElement>("#font-value").value = `${Math.round(settings.fontScale * 100)}%`;
  localStorage.setItem("settings", JSON.stringify(settings));
  code.view.requestMeasure();
}

function setFontScale(scale: number) {
  settings = { ...settings, fontScale: clampScale(scale) };
  applySettings();
  flash(`Tamaño de letra: ${Math.round(settings.fontScale * 100)}%`, 1500);
}

lineWidthSelect.addEventListener("change", () => {
  settings = { ...settings, lineWidth: lineWidthSelect.value as Settings["lineWidth"] };
  applySettings();
});
marginInputs.forEach((input) =>
  input.addEventListener("change", () => {
    const side = input.dataset.side as keyof Margins;
    const value = Number(input.value);
    const valid = input.value.trim() !== "" && Number.isFinite(value) && value >= 0 && value <= MARGIN_MAX_MM;
    if (valid) settings = { ...settings, margins: { ...settings.margins, [side]: value } };
    applySettings(); // an invalid entry is reverted to the stored value
  }),
);
$<HTMLButtonElement>("#margins-reset").addEventListener("click", () => {
  settings = { ...settings, margins: { ...DEFAULT_MARGINS } };
  applySettings();
});
autosaveBox.addEventListener("change", () => {
  settings = { ...settings, autosave: autosaveBox.checked };
  applySettings();
  if (settings.autosave) void save();
});
$<HTMLButtonElement>("#font-up").addEventListener("click", () => setFontScale(settings.fontScale + FONT_SCALE.step));
$<HTMLButtonElement>("#font-down").addEventListener("click", () => setFontScale(settings.fontScale - FONT_SCALE.step));
$<HTMLButtonElement>("#settings").addEventListener("click", (e) => {
  e.stopPropagation();
  settingsPanel.hidden = !settingsPanel.hidden;
});
document.addEventListener("mousedown", (e) => {
  if (!settingsPanel.hidden && !settingsPanel.contains(e.target as Node) && !(e.target as HTMLElement).closest("#settings")) {
    settingsPanel.hidden = true;
  }
});

async function setFocusMode(on: boolean) {
  document.body.classList.toggle("focus-mode", on);
  try {
    await appWindow.setFullscreen(on);
  } catch {
    /* fullscreen not available: the layout change still applies */
  }
  if (on) flash("Modo sin distracciones: F11 o Esc para salir", 3000);
  activeEditor().focus();
}
const inFocusMode = () => document.body.classList.contains("focus-mode");

// ---------- Sidebar visibility ----------

const sidebarBtn = $<HTMLButtonElement>("#toggle-sidebar");
function setSidebarVisible(visible: boolean) {
  document.body.classList.toggle("sidebar-hidden", !visible);
  sidebarBtn.setAttribute("aria-pressed", String(visible));
  localStorage.setItem("sidebarHidden", String(!visible));
}
const sidebarVisible = () => !document.body.classList.contains("sidebar-hidden");
setSidebarVisible(localStorage.getItem("sidebarHidden") !== "true");
sidebarBtn.addEventListener("click", () => setSidebarVisible(!sidebarVisible()));

// ---------- Theme wiring ----------

function refreshTheme() {
  applyTheme();
  code.setDark(isDark);
  mermaidReady = null;
  if (state.mode === "design") void mountDesign(splitFrontMatter(currentMarkdown()).body, isDirty() ? "dirty" : "fresh");
}

darkQuery.addEventListener("change", () => themeChoice === "system" && refreshTheme());
themeSelect.addEventListener("change", () => {
  themeChoice = parseThemeChoice(themeSelect.value);
  localStorage.setItem("theme", themeChoice);
  refreshTheme();
});

// ---------- Links in the design editor ----------

// Never navigate the webview. Ctrl/Cmd+click opens a relative markdown link (D1)
// or jumps to an anchor.
designEl.addEventListener("click", (e) => {
  const a = (e.target as HTMLElement).closest("a");
  if (!a) return;
  e.preventDefault();
  if (!(e.metaKey || e.ctrlKey)) return;
  const href = a.getAttribute("href") ?? "";
  if (href.startsWith("#")) {
    const id = decodeURIComponent(href.slice(1)).toLowerCase();
    const outline = extractOutline(currentMarkdown());
    const index = outline.findIndex((h) => h.text.toLowerCase().replace(/\s+/g, "-") === id);
    if (index !== -1) activeEditor().revealHeading(index, outline[index].line);
  } else if (state.path && !isExternalUrl(href) && /\.(md|markdown)(#.*)?$/i.test(href)) {
    void openFile(resolveRelative(state.path, href.split("#")[0]));
  }
});

// ---------- Toolbar & shortcuts ----------

toggleBtn.addEventListener("click", () => void setMode(state.mode === "design" ? "code" : "design"));
readonlyBtn.addEventListener("click", () => setReadOnly(!state.readOnly));
$<HTMLButtonElement>("#open-folder").addEventListener("click", () => void pickFolder());
$<HTMLButtonElement>("#new-file").addEventListener("click", () => void newFile());
$<HTMLButtonElement>("#open-file").addEventListener("click", () => void pickFile());
$<HTMLButtonElement>("#find").addEventListener("click", () => findBar.open());
$<HTMLButtonElement>("#focus-mode").addEventListener("click", () => void setFocusMode(!inFocusMode()));
saveBtn.addEventListener("click", () => void save());

window.addEventListener(
  "keydown",
  (e) => {
    if (e.key === "F11") {
      e.preventDefault();
      void setFocusMode(!inFocusMode());
      return;
    }
    if (e.key === "Escape" && inFocusMode() && !findBar.isOpen) {
      void setFocusMode(false);
      return;
    }
    if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
    const key = e.key.toLowerCase();
    const shift = e.shiftKey;
    const actions: Record<string, (() => void) | undefined> = {
      s: () => void save(),
      o: () => void (shift ? pickFolder() : pickFile()),
      e: () => void setMode(state.mode === "design" ? "code" : "design"),
      f: () => {
        if (!shift) return findBar.open();
        setSidebarVisible(true);
        sidebar.focusSearch();
      },
      "\\": () => setSidebarVisible(!sidebarVisible()),
      p: () => (shift ? void printDocument() : openQuickOpen()),
      n: () => void newFile(),
      c: shift ? () => void copyAsHtml() : undefined,
      "=": () => setFontScale(settings.fontScale + FONT_SCALE.step),
      "+": () => setFontScale(settings.fontScale + FONT_SCALE.step),
      "-": () => setFontScale(settings.fontScale - FONT_SCALE.step),
      "0": () => setFontScale(1),
    };
    // Formatting shortcuts in design mode (code mode has its own keymap).
    if (state.mode === "design" && design && !state.readOnly && !shift) {
      if (/^[1-6]$/.test(key)) actions[key] = () => design!.heading(Number(key));
      if (key === "k") actions.k = () => design!.link();
    }
    const action = actions[key];
    if (action) {
      e.preventDefault();
      e.stopPropagation();
      action();
    }
  },
  { capture: true },
);

void appWindow.onCloseRequested(async (event) => {
  if (!(await confirmDiscard())) event.preventDefault();
});

// ---------- Startup ----------

applySettings();
void (async () => {
  await mountDesign(WELCOME, "fresh");
  const lastFolder = localStorage.getItem("lastFolder");
  if (lastFolder) await loadFolder(lastFolder);
  await openExternalPaths(await api.takePendingPaths());
})();

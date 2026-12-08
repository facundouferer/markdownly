import { invoke } from "@tauri-apps/api/core";
import type { Margins } from "./settings";

/** Typed wrappers for the Rust commands (src-tauri/src/lib.rs). */

export type TreeNode = { name: string; path: string; is_dir: boolean; children: TreeNode[] };
export type SearchHit = { path: string; line: number; text: string };

export const api = {
  readFile: (path: string) => invoke<string>("read_file", { path }),
  /** Returns the new modification time (ms). */
  writeFile: (path: string, content: string) => invoke<number>("write_file", { path, content }),
  fileMtime: (path: string) => invoke<number | null>("file_mtime", { path }),
  listMarkdownTree: (root: string) => invoke<TreeNode[]>("list_markdown_tree", { root }),
  createFile: (path: string) => invoke<void>("create_file", { path }),
  createDir: (path: string) => invoke<void>("create_dir", { path }),
  renamePath: (from: string, to: string) => invoke<void>("rename_path", { from, to }),
  trashPath: (path: string) => invoke<void>("trash_path", { path }),
  searchFolder: (root: string, query: string, maxResults = 300) =>
    invoke<SearchHit[]>("search_folder", { root, query, maxResults }),
  readImageDataUrl: (path: string) => invoke<string>("read_image_data_url", { path }),
  /** Saves bytes into `<doc dir>/assets/`; returns the relative path. */
  saveAsset: (docPath: string, fileName: string, bytes: Uint8Array) =>
    invoke<string>("save_asset", { docPath, fileName, bytes: Array.from(bytes) }),
  copyAsset: (docPath: string, sourcePath: string) => invoke<string>("copy_asset", { docPath, sourcePath }),
  renderHtml: (source: string) => invoke<string>("render_html", { source }),
  /** Native A4 PDF export. Rejects with "unsupported" where the platform has none (Linux). */
  exportPdf: (path: string, margins: Margins) => invoke<void>("export_pdf", { path, margins }),
  /** Native print dialog with margins (macOS). Rejects with "unsupported" elsewhere. */
  printPage: (margins: Margins) => invoke<void>("print_page", { margins }),
  takePendingPaths: () => invoke<string[]>("take_pending_paths"),
};

export const errorText = (err: unknown) => (err instanceof Error ? err.message : String(err));

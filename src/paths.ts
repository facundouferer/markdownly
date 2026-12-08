const MARKDOWN_EXT = /\.(md|markdown|mdx|mdown|mkd)$/i;
const IMAGE_EXT = /\.(png|jpe?g|gif|webp|svg|bmp|ico|avif)$/i;

export const separatorOf = (path: string) => (path.includes("\\") && !path.includes("/") ? "\\" : "/");

export function baseName(path: string): string {
  return path.split(/[\\/]/).pop() ?? path;
}

export function dirName(path: string): string {
  const i = Math.max(path.lastIndexOf("/"), path.lastIndexOf("\\"));
  return i <= 0 ? path.slice(0, i + 1) : path.slice(0, i);
}

export function joinPath(dir: string, name: string): string {
  const sep = separatorOf(dir);
  return dir.endsWith(sep) ? dir + name : dir + sep + name;
}

/** Resolves a relative link (URL-encoded, `/` separated) against a file path. */
export function resolveRelative(fromFile: string, rel: string): string {
  const sep = separatorOf(fromFile);
  const parts = fromFile.split(/[\\/]/).slice(0, -1);
  for (const seg of safeDecode(rel).split(/[\\/]/)) {
    if (seg === "..") parts.pop();
    else if (seg && seg !== ".") parts.push(seg);
  }
  return parts.join(sep);
}

export function isExternalUrl(url: string): boolean {
  return /^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith("//");
}

export const isImagePath = (path: string) => IMAGE_EXT.test(path);
export const isMarkdownPath = (path: string) => MARKDOWN_EXT.test(path);

export function pushRecent(list: readonly string[], path: string, max = 10): string[] {
  return [path, ...list.filter((p) => p !== path)].slice(0, max);
}

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

const MIME_EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "image/webp": "webp",
  "image/svg+xml": "svg",
  "image/bmp": "bmp",
  "image/x-icon": "ico",
  "image/vnd.microsoft.icon": "ico",
  "image/avif": "avif",
};

/** A file name for a pasted/uploaded image that always ends in an image extension. */
export function imageFileName(name: string, mime: string): string {
  if (isImagePath(name)) return name;
  const ext = MIME_EXT[mime] ?? "png";
  return `${name || "imagen"}.${ext}`;
}

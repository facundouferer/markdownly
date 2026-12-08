export type LineWidth = "narrow" | "normal" | "wide" | "full";

export type Settings = {
  lineWidth: LineWidth;
  /** Document font scale, 0.7–2. */
  fontScale: number;
  autosave: boolean;
  /** Print and PDF page margins, in millimetres. */
  margins: Margins;
};

export type Margins = { top: number; right: number; bottom: number; left: number };

/** Classic A4 margins (2.5 cm top/bottom, 3 cm left/right). */
export const DEFAULT_MARGINS: Margins = { top: 25, right: 30, bottom: 25, left: 30 };
export const MARGIN_MAX_MM = 100;

export const LINE_WIDTHS: ReadonlyArray<{ id: LineWidth; label: string; css: string }> = [
  { id: "narrow", label: "Estrecho (65 caracteres)", css: "65ch" },
  { id: "normal", label: "Normal (80 caracteres)", css: "80ch" },
  { id: "wide", label: "Ancho (100 caracteres)", css: "100ch" },
  { id: "full", label: "Completo", css: "none" },
];

export const DEFAULT_SETTINGS: Settings = { lineWidth: "normal", fontScale: 1, autosave: false, margins: DEFAULT_MARGINS };
export const FONT_SCALE = { min: 0.7, max: 2, step: 0.1 };

export function clampScale(scale: number): number {
  const rounded = Math.round(scale * 10) / 10;
  return Math.min(FONT_SCALE.max, Math.max(FONT_SCALE.min, rounded));
}

export function parseSettings(raw: string | null): Settings {
  let data: Partial<Settings> = {};
  try {
    data = raw ? JSON.parse(raw) : {};
  } catch {
    data = {};
  }
  return {
    lineWidth: LINE_WIDTHS.some((w) => w.id === data.lineWidth) ? data.lineWidth! : DEFAULT_SETTINGS.lineWidth,
    fontScale: typeof data.fontScale === "number" && Number.isFinite(data.fontScale) ? clampScale(data.fontScale) : 1,
    autosave: data.autosave === true,
    margins: parseMargins(data.margins),
  };
}

function parseMargins(raw: unknown): Margins {
  const data = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const side = (key: keyof Margins) => {
    const value = data[key];
    return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= MARGIN_MAX_MM ? value : DEFAULT_MARGINS[key];
  };
  return { top: side("top"), right: side("right"), bottom: side("bottom"), left: side("left") };
}

/** The `@page` rule applied when printing or exporting to PDF. */
export function marginsCss(m: Margins): string {
  return `@page { size: A4; margin: ${m.top}mm ${m.right}mm ${m.bottom}mm ${m.left}mm; }`;
}

export type LineWidth = "narrow" | "normal" | "wide" | "full";

export type Settings = {
  lineWidth: LineWidth;
  /** Document font scale, 0.7–2. */
  fontScale: number;
  autosave: boolean;
};

export const LINE_WIDTHS: ReadonlyArray<{ id: LineWidth; label: string; css: string }> = [
  { id: "narrow", label: "Estrecho (65 caracteres)", css: "65ch" },
  { id: "normal", label: "Normal (80 caracteres)", css: "80ch" },
  { id: "wide", label: "Ancho (100 caracteres)", css: "100ch" },
  { id: "full", label: "Completo", css: "none" },
];

export const DEFAULT_SETTINGS: Settings = { lineWidth: "normal", fontScale: 1, autosave: false };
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
  };
}

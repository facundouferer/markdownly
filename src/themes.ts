export type ThemeId = "light" | "dark" | "nord" | "sepia";
export type ThemeChoice = ThemeId | "system";

/** Concrete themes; their colors live in styles.css under [data-theme="<id>"]. */
export const THEMES: ReadonlyArray<{ id: ThemeId; label: string; dark: boolean }> = [
  { id: "light", label: "Claro", dark: false },
  { id: "dark", label: "Oscuro", dark: true },
  { id: "nord", label: "Nord", dark: true },
  { id: "sepia", label: "Sepia", dark: false },
];

export const THEME_CHOICES: ReadonlyArray<{ id: ThemeChoice; label: string }> = [
  { id: "system", label: "Sistema" },
  ...THEMES,
];

export function parseThemeChoice(stored: string | null): ThemeChoice {
  return THEME_CHOICES.some((t) => t.id === stored) ? (stored as ThemeChoice) : "system";
}

export function resolveTheme(choice: ThemeChoice, systemDark: boolean): { id: ThemeId; dark: boolean } {
  if (choice === "system") return systemDark ? { id: "dark", dark: true } : { id: "light", dark: false };
  const theme = THEMES.find((t) => t.id === choice)!;
  return { id: theme.id, dark: theme.dark };
}

import type { appColors } from "./pwa/config";

export const themeKey = "first-arc-theme";
export const systemDark = "(prefers-color-scheme: dark)";

export type ThemePreference = "light" | "dark" | "system";

export function parseTheme(value: string | null): ThemePreference {
  return value === "light" || value === "dark" ? value : "system";
}

export function resolveTheme(preference: ThemePreference, darkDevice: boolean) {
  return preference === "system" ? (darkDevice ? "dark" : "light") : preference;
}

export function applyTheme(theme: "light" | "dark", colors: typeof appColors) {
  document.documentElement.dataset.theme = theme;
  for (const meta of document.querySelectorAll<HTMLMetaElement>("meta[name=theme-color]")) {
    meta.content = colors[theme].theme;
  }
  const manifest = document.querySelector<HTMLLinkElement>("link[rel=manifest]");
  if (manifest) manifest.href = theme === "dark" ? "/manifest-dark.webmanifest" : "/manifest.webmanifest";
}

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
  const meta = document.querySelector<HTMLMetaElement>("#arc-theme-color") ?? document.createElement("meta");
  meta.id = "arc-theme-color";
  meta.name = "theme-color";
  meta.content = colors[theme].theme;
  if (!meta.isConnected) document.head.append(meta);

  const manifest = document.querySelector<HTMLLinkElement>("#arc-manifest") ?? document.createElement("link");
  manifest.id = "arc-manifest";
  manifest.rel = "manifest";
  const href = theme === "dark" ? "/manifest-dark.webmanifest" : "/manifest.webmanifest";
  if (manifest.getAttribute("href") !== href) manifest.href = href;
  if (!manifest.isConnected) document.head.append(manifest);
}

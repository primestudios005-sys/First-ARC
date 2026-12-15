import type { MetadataRoute } from "next";

export const appName = "First Arc";
export const appColors = {
  light: { theme: "#FFFFFF", background: "#FFFFFF" },
  dark: { theme: "#0B0C0F", background: "#0B0C0F" },
} as const;
export const appleTouchIcon = "/icons/apple-touch-icon.png";

export const appManifest: MetadataRoute.Manifest = {
  id: "/",
  name: appName,
  short_name: appName,
  start_url: "/today",
  scope: "/",
  display: "fullscreen",
  theme_color: appColors.light.theme,
  background_color: appColors.light.background,
  icons: [
    { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
    { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
  ],
};

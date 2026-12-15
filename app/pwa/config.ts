import type { MetadataRoute } from "next";

export const appName = "First Arc";
export const appThemeColor = "#0a0a0c";
export const appleTouchIcon = "/icons/apple-touch-icon.png";

export const appManifest: MetadataRoute.Manifest = {
  id: "/",
  name: appName,
  short_name: appName,
  start_url: "/today",
  scope: "/",
  display: "fullscreen",
  theme_color: appThemeColor,
  background_color: appThemeColor,
  icons: [
    { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
    { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
  ],
};

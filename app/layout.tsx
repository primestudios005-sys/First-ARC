import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import type { ReactNode } from "react";
import { appName, appColors, appleTouchIcon } from "./pwa/config";
import { InstallSupport } from "./pwa/install";
import { applyTheme, parseTheme, resolveTheme, systemDark, themeKey } from "./theme-preference";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Sign in | First Arc",
  description: "First Arc growth planner and accountability tracker.",
  applicationName: appName,
  appleWebApp: { capable: true, title: appName, statusBarStyle: "default" },
  other: { "apple-mobile-web-app-capable": "yes" },
  icons: { icon: "/icons/favicon.png", apple: appleTouchIcon },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: appColors.light.theme },
    { media: "(prefers-color-scheme: dark)", color: appColors.dark.theme },
  ],
};

const beforePaint = `(() => {
  let value = null;
  try { value = localStorage.getItem(${JSON.stringify(themeKey)}); } catch {}
  const preference = (${parseTheme.toString()})(value);
  const apply = () => {
    const dark = matchMedia(${JSON.stringify(systemDark)}).matches;
    (${applyTheme.toString()})((${resolveTheme.toString()})(preference, dark), ${JSON.stringify(appColors)});
  };
  apply();
  if (document.readyState === "loading") {
    const observer = new MutationObserver(() => {
      if (!document.querySelector("link[rel=manifest]")) return;
      apply();
    });
    observer.observe(document.head, { childList: true });
    document.addEventListener("DOMContentLoaded", () => { apply(); observer.disconnect(); }, { once: true });
  }
})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: beforePaint }} /></head>
      <body><InstallSupport>{children}</InstallSupport></body>
    </html>
  );
}

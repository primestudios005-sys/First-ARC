import type { Metadata } from "next";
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

const beforePaint = `(() => {
  let value = null;
  try { value = localStorage.getItem(${JSON.stringify(themeKey)}); } catch {}
  const preference = (${parseTheme.toString()})(value);
  const dark = matchMedia(${JSON.stringify(systemDark)}).matches;
  (${applyTheme.toString()})((${resolveTheme.toString()})(preference, dark), ${JSON.stringify(appColors)});
})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <head>
        <link id="arc-manifest" rel="manifest" href="/manifest.webmanifest" suppressHydrationWarning />
        <meta name="theme-color" media="(prefers-color-scheme: light)" content={appColors.light.theme} suppressHydrationWarning />
        <meta name="theme-color" media="(prefers-color-scheme: dark)" content={appColors.dark.theme} suppressHydrationWarning />
        <script dangerouslySetInnerHTML={{ __html: beforePaint }} />
      </head>
      <body><InstallSupport>{children}</InstallSupport></body>
    </html>
  );
}

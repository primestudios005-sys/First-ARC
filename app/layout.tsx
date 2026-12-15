import type { Metadata, Viewport } from "next";
import type { CSSProperties, ReactNode } from "react";
import { appName, appThemeColor, appleTouchIcon } from "./pwa/config";
import { InstallSupport } from "./pwa/install";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sign in | First Arc",
  description: "First Arc growth planner and accountability tracker.",
  applicationName: appName,
  appleWebApp: { capable: true, title: appName, statusBarStyle: "black" },
  other: { "apple-mobile-web-app-capable": "yes" },
  icons: { icon: "/icons/icon-192.png", apple: appleTouchIcon },
};

export const viewport: Viewport = { themeColor: appThemeColor };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" style={{ "--first-arc-background": appThemeColor } as CSSProperties}>
      <body className="bg-background text-ink antialiased"><InstallSupport>{children}</InstallSupport></body>
    </html>
  );
}

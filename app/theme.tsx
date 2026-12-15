"use client";

import { useSyncExternalStore } from "react";
import { appColors } from "./pwa/config";
import { applyTheme, parseTheme, resolveTheme, systemDark, themeKey, type ThemePreference } from "./theme-preference";
import { Icon } from "./icons";

const themeChanged = "first-arc-theme-change";
const serverPreference = () => "system" as const;

function preference() {
  try {
    return parseTheme(localStorage.getItem(themeKey));
  } catch {
    return parseTheme(document.documentElement.dataset.themePreference ?? null);
  }
}

function currentTheme() {
  return resolveTheme(preference(), matchMedia(systemDark).matches);
}

function syncTheme() {
  applyTheme(currentTheme(), appColors);
}

function subscribe(callback: () => void) {
  const query = matchMedia(systemDark);
  function update() {
    syncTheme();
    callback();
  }
  query.addEventListener("change", update);
  window.addEventListener("storage", update);
  window.addEventListener(themeChanged, update);
  return () => {
    query.removeEventListener("change", update);
    window.removeEventListener("storage", update);
    window.removeEventListener(themeChanged, update);
  };
}

function setTheme(value: ThemePreference) {
  document.documentElement.dataset.themePreference = value;
  try {
    localStorage.setItem(themeKey, value);
  } catch {
    // A restricted browser can still use the choice for the current page.
  }
  syncTheme();
  window.dispatchEvent(new Event(themeChanged));
}

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, currentTheme, () => "light");
  const target = theme === "dark" ? "light" : "dark";
  return <button type="button" className="arc-quiet size-11 justify-center"
    aria-label={`Switch to ${target} theme`} onClick={() => setTheme(target)}>
    <Icon name={theme === "dark" ? "sun" : "moon"} />
  </button>;
}

export function ThemeSettings() {
  const value = useSyncExternalStore(subscribe, preference, serverPreference);
  return <section className="arc-card space-y-3">
    <h2 className="text-xl font-semibold">Appearance</h2>
    <label htmlFor="appearance-theme" className="block">Theme</label>
    <select id="appearance-theme" value={value} className="arc-input max-w-xs"
        onChange={(event) => setTheme(parseTheme(event.target.value))}>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
        <option value="system">System</option>
    </select>
    <p className="text-sm text-muted">System follows this device. Your choice is saved on this device.</p>
  </section>;
}

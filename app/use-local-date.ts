"use client";

import { useSyncExternalStore } from "react";
import { calendarDate } from "./today/schedule";

export function browserDate() {
  return calendarDate(new Date(), Intl.DateTimeFormat().resolvedOptions().timeZone);
}

function subscribeToDate(refresh: () => void) {
  const interval = window.setInterval(refresh, 15_000);
  window.addEventListener("focus", refresh);
  return () => {
    window.clearInterval(interval);
    window.removeEventListener("focus", refresh);
  };
}

export function useLocalDate() {
  return useSyncExternalStore<string | null>(subscribeToDate, browserDate, () => null);
}

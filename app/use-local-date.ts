"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { calendarDate } from "./today/schedule";
import { loadAccountSettings } from "./settings/account-data";

export function browserDate(timeZone?: string | null) {
  return calendarDate(new Date(), timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone);
}

function subscribeToDate(refresh: () => void) {
  const interval = window.setInterval(refresh, 15_000);
  window.addEventListener("focus", refresh);
  return () => {
    window.clearInterval(interval);
    window.removeEventListener("focus", refresh);
  };
}

export function useAccountTimeZone(client: SupabaseClient | null | undefined, owner: string | null | undefined) {
  const [loaded, setLoaded] = useState<{ owner: string; timeZone: string | null }>();
  useEffect(() => {
    if (!client || !owner) return;
    let controller: AbortController | undefined;
    function refresh() {
      if (!client || !owner) return;
      controller?.abort();
      const request = new AbortController();
      controller = request;
      void loadAccountSettings(client, owner, request.signal).then((settings) => {
        if (request.signal.aborted) return;
        const zone = settings?.time_zone ?? null;
        if (zone) new Intl.DateTimeFormat(undefined, { timeZone: zone });
        setLoaded({ owner, timeZone: zone });
      }).catch(() => {
        if (!request.signal.aborted) setLoaded((current) => current?.owner === owner ? current : { owner, timeZone: null });
      });
    }
    refresh();
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      controller?.abort();
    };
  }, [client, owner]);

  return owner ? loaded?.owner === owner ? loaded.timeZone : undefined : null;
}

export function useLocalDate(timeZone: string | null | undefined) {
  return useSyncExternalStore<string | null>(subscribeToDate,
    () => timeZone === undefined ? null : browserDate(timeZone), () => null);
}

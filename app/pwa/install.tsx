"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

type InstallPrompt = Event & { prompt: () => Promise<unknown> };
const InstallContext = createContext<(() => void) | null>(null);

export function InstallSupport({ children }: { children: ReactNode }) {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);

  useEffect(() => {
    function capture(event: Event) {
      const installEvent = event as InstallPrompt;
      if (typeof installEvent.prompt !== "function") return;
      event.preventDefault();
      setPrompt(installEvent);
    }
    function clear() {
      setPrompt(null);
    }

    window.addEventListener("beforeinstallprompt", capture);
    window.addEventListener("appinstalled", clear);
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    return () => {
      window.removeEventListener("beforeinstallprompt", capture);
      window.removeEventListener("appinstalled", clear);
    };
  }, []);

  function install() {
    if (!prompt) return;
    setPrompt(null);
    void prompt.prompt().catch(() => {});
  }

  return <InstallContext.Provider value={prompt ? install : null}>{children}</InstallContext.Provider>;
}

export function InstallButton() {
  const install = useContext(InstallContext);
  if (!install) return null;
  return (
    <button type="button" onClick={install} className="arc-primary">
      Install First Arc
    </button>
  );
}

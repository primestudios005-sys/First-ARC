"use client";

import { useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSupabase } from "../../supabase";

export default function GoogleCallback() {
  const client = useSupabase();
  const router = useRouter();
  const params = useSearchParams();
  const code = params.get("code");
  const providerError = params.get("error");
  const errorCode = params.get("error_code");
  const exchange = useRef<{ code: string; result: Promise<boolean> } | null>(null);

  useEffect(() => {
    if (providerError === "access_denied" || errorCode === "access_denied") {
      router.replace("/sign-in?google=cancelled");
      return;
    }
    if (providerError || errorCode || !code || client === null) {
      router.replace("/sign-in?google=failed");
      return;
    }
    if (!client) return;

    // The PKCE code is single use. Reuse the exchange if React reruns this effect.
    if (exchange.current?.code !== code) {
      exchange.current = {
        code,
        result: client.auth.exchangeCodeForSession(code)
          .then(({ data, error }) => !error && Boolean(data.session))
          .catch(() => false),
      };
    }
    let active = true;
    void exchange.current.result.then((signedIn) => {
      if (active) router.replace(signedIn ? "/today" : "/sign-in?google=failed");
    });
    return () => { active = false; };
  }, [client, code, errorCode, providerError, router]);

  return <p role="status">Finishing Google sign-in…</p>;
}

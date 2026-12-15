"use client";

import { useEffect, useState } from "react";
import { useSupabase } from "./supabase";

export function useSignedIn() {
  const client = useSupabase();
  const [signedIn, setSignedIn] = useState<boolean>();
  useEffect(() => {
    if (!client) return;
    const { data } = client.auth.onAuthStateChange((_event, session) => setSignedIn(Boolean(session)));
    return () => data.subscription.unsubscribe();
  }, [client]);

  return client === null ? false : signedIn;
}

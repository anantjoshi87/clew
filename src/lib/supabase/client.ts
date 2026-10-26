/**
 * Supabase browser client that carries the Clerk session token.
 *
 * Uses Clerk's useSession() to get a fresh token for each request.
 * The accessToken function is called by supabase-js before every
 * request, so the token is always current.
 */

"use client";

import { useSession } from "@clerk/nextjs";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { useMemo, useEffect } from "react";

export function useSupabaseClient() {
  const { session, isLoaded } = useSession();

  const client = useMemo(() => {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

    return createSupabaseClient(supabaseUrl, supabaseKey, {
      accessToken: async () => {
        return (await session?.getToken({ template: "supabase" })) ?? null;
      },
      global: {
        fetch: async (url, options = {}) => {
          const token = await session?.getToken({ template: "supabase" });
          const headers = new Headers(options.headers);
          if (token) {
            headers.set("Authorization", `Bearer ${token}`);
          }
          return fetch(url, { ...options, headers });
        },
      },
    });
  }, [session]);

  // Keep Realtime socket authorization in sync with Clerk session
  useEffect(() => {
    if (isLoaded && session) {
      session.getToken({ template: "supabase" }).then((token) => {
        if (token) {
          client.realtime.setAuth(token).catch(() => {});
        }
      });
    }
  }, [client, isLoaded, session]);

  return client;
}

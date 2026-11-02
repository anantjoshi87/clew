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
import { useMemo } from "react";

export function useSupabaseClient() {
  const { session } = useSession();

  return useMemo(() => { 
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

    return createSupabaseClient(supabaseUrl, supabaseKey, {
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
}

/**
 * Supabase server client that carries the Clerk session token.
 *
 * The token comes from a Clerk JWT template named "supabase".
 * That template must exist in the Clerk dashboard and include
 * the org_id claim so RLS policies can read it later.
 *
 * Nothing queries anything yet, but the client is wired so the
 * token travels with every request — a client constructed without
 * it looks fine until the first RLS policy, then returns nothing.
 */

import { auth } from "@clerk/nextjs/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

export async function createClient(
  tokenOverride?: string | (() => Promise<string | null>) | null
) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

  let getAccessToken: () => Promise<string | null>;
  if (typeof tokenOverride === "function") {
    getAccessToken = tokenOverride;
  } else if (typeof tokenOverride === "string") {
    getAccessToken = async () => tokenOverride;
  } else if (tokenOverride === null) {
    getAccessToken = async () => null;
  } else {
    const { getToken } = await auth();
    getAccessToken = async () => (await getToken({ template: "supabase" })) ?? null;
  }

  return createSupabaseClient(supabaseUrl, supabaseKey, {
    accessToken: getAccessToken,
    global: {
      fetch: async (url, options = {}) => {
        const token = await getAccessToken();
        const headers = new Headers(options.headers);
        if (token) {
          headers.set("Authorization", `Bearer ${token}`);
        }
        return fetch(url, { ...options, headers });
      },
    },
  });
}

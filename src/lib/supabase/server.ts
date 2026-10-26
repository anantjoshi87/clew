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

export async function createClient(tokenOverride?: string | null) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

  const token =
    tokenOverride !== undefined
      ? tokenOverride
      : await (await auth()).getToken({ template: "supabase" });

  return createSupabaseClient(supabaseUrl, supabaseKey, {
    global: {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    },
  });
}

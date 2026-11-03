/**
 * Validate required environment variables at import time.
 * Imported by the root layout so a missing value crashes on boot,
 * not three screens later with a confusing error.
 */

function require(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Missing environment variable: ${name}. Add it to .env.local and restart.`,
    );
  }
  return value;
}

export const env = {
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: require(
    "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY",
  ),
  CLERK_SECRET_KEY: require("CLERK_SECRET_KEY"),
  NEXT_PUBLIC_SUPABASE_URL: require("NEXT_PUBLIC_SUPABASE_URL"),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: require(
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  ),
} as const;

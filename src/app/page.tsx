/**
 * Main workspace page.
 *
 * Protected by the middleware — only signed-in users with an
 * active org reach this. Reads the org from Clerk's auth() on the
 * server, so the org name is in the first paint, not after hydration.
 */

import { auth } from "@clerk/nextjs/server";
import { AppShell } from "@/components/app-shell";

export const instant = false;

export default async function Home() {
  const { orgId, orgSlug } = await auth();

  return (
    <AppShell>
      <div className="flex flex-1 items-center justify-center">
        <div className="text-center">
          <p className="text-xs text-muted-foreground">
            Organization:{" "}
            <code className="font-mono text-foreground">
              {orgSlug ?? orgId ?? "none"}
            </code>
          </p>
        </div>
      </div>
    </AppShell>
  );
}

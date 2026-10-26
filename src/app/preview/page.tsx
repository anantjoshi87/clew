/**
 * Preview route.
 *
 * Renders parsed data through the real interface without an account,
 * database, or network connection.
 * Scaffolding for interface and canvas development.
 */

import sampleData from "@/data/sample-repo.json";
import type { ParseResult } from "../../../parser/types";
import { CanvasShell } from "@/components/canvas/canvas-shell";

export const metadata = {
  title: "Preview — Clew",
};

export default function PreviewPage() {
  const data = sampleData as unknown as ParseResult;

  return (
    <div className="h-screen w-screen overflow-hidden">
      <CanvasShell data={data} repoName="hono" />
    </div>
  );
}

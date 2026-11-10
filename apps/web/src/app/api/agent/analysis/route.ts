/**
 * Read-only HTTP surface for Clew agent tools.
 *
 * Reads an analysis without a signed-in user of its own by verifying the
 * short-lived signed credential. Calls the same graph functions that draw
 * the canvas rather than reimplementing them.
 */

import { createClient } from "@supabase/supabase-js";
import { verifyAnalysisCredential } from "@/server/agent-auth";
import { transitiveWalk, TraversalDirection } from "@/lib/graph/traversal";
import { ParsedEdge, ParsedFile } from "../../../../../parser/types";

function isString(val: unknown): val is string {
  return typeof val === "string";
}

export async function POST(req: Request) {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return new Response(
      JSON.stringify({ detail: "Unauthorized: Bearer signed credential required." }),
      { status: 401, headers: { "Content-Type": "application/json" } }
    );
  }

  const token = authHeader.substring(7).trim();
  let claims;
  try {
    claims = verifyAnalysisCredential(token);
  } catch (err) {
    return new Response(
      JSON.stringify({ detail: `Unauthorized: ${err instanceof Error ? err.message : String(err)}` }),
      { status: 401, headers: { "Content-Type": "application/json" } }
    );
  }

  const analysisId = claims.analysis_id;

  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return new Response(
      JSON.stringify({ detail: "Bad Request: JSON body required." }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  if (!isString(body.action)) {
    return new Response(
      JSON.stringify({ detail: "Bad Request: action is required and must be a string." }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }
  const action = body.action.trim();
  if (!action) {
    return new Response(
      JSON.stringify({ detail: "Bad Request: action is required." }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!supabaseUrl || !supabaseAnonKey) {
    return new Response(
      JSON.stringify({ detail: "Server error: Supabase configuration missing." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  // Scoped Supabase client using the verified signed credential (RLS enforced)
  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false },
  });

  try {
    switch (action) {
      case "summary": {
        const fetchFiles = async () => {
          const pageSize = 1000;
          let start = 0;
          const all: Array<{ id: string; lines: number | null; fan_in: number | null; fan_out: number | null }> = [];
          while (true) {
            const res = await supabase
              .from("files")
              .select("id, lines, fan_in, fan_out")
              .eq("analysis_id", analysisId)
              .range(start, start + pageSize - 1);
            if (res.error) throw res.error;
            const batch = res.data || [];
            all.push(...batch);
            if (batch.length < pageSize) break;
            start += pageSize;
          }
          return all;
        };

        const fetchRoles = async () => {
          const pageSize = 1000;
          let start = 0;
          const all: Array<{ role: string | null }> = [];
          while (true) {
            const res = await supabase
              .from("file_roles")
              .select("role")
              .eq("analysis_id", analysisId)
              .range(start, start + pageSize - 1);
            if (res.error) throw res.error;
            const batch = res.data || [];
            all.push(...batch);
            if (batch.length < pageSize) break;
            start += pageSize;
          }
          return all;
        };

        const [analysisRes, unresolvedRes, files, rolesData] = await Promise.all([
          supabase
            .from("analyses")
            .select("id, status, commit_sha, summary, stats, projects(name, repo_url)")
            .eq("id", analysisId)
            .maybeSingle(),
          supabase
            .from("edges")
            .select("id", { count: "exact" })
            .eq("analysis_id", analysisId)
            .eq("is_resolved", false),
          fetchFiles(),
          fetchRoles(),
        ]);

        if (analysisRes.error || !analysisRes.data) {
          return new Response(
            JSON.stringify({ detail: "Analysis not found or access denied." }),
            { status: 404, headers: { "Content-Type": "application/json" } }
          );
        }

        const analysis = analysisRes.data;
        const project = analysis.projects as { name?: string; repo_url?: string } | null;
        const totalLines = files.reduce((acc, f) => acc + (f.lines || 0), 0);

        const roleCounts: Record<string, number> = {};
        for (const r of rolesData) {
          if (r.role) {
            roleCounts[r.role] = (roleCounts[r.role] || 0) + 1;
          }
        }

        return new Response(
          JSON.stringify({
            repository: project?.name || "unknown",
            repoUrl: project?.repo_url || "",
            commitSha: analysis.commit_sha || "",
            status: analysis.status,
            framework: (analysis.stats as Record<string, unknown>)?.framework || "unknown",
            filesCount: files.length,
            totalLines,
            unresolvedCount: unresolvedRes.count || 0,
            roles: roleCounts,
            summary: analysis.summary || "",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      case "search": {
        if (!isString(body.query)) {
          return new Response(
            JSON.stringify({ detail: "query parameter required and must be a string." }),
            { status: 400, headers: { "Content-Type": "application/json" } }
          );
        }
        const query = body.query.trim().replace(/^\//, "");
        if (!query) {
          return new Response(
            JSON.stringify({ detail: "query parameter required." }),
            { status: 400, headers: { "Content-Type": "application/json" } }
          );
        }

        const { data, error } = await supabase
          .from("files")
          .select("path, name, extension, lines, fan_in, fan_out")
          .eq("analysis_id", analysisId)
          .ilike("path", `%${query}%`)
          .order("path", { ascending: true })
          .limit(50);

        if (error) throw error;
        return new Response(JSON.stringify({ files: data || [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }

      case "roles": {
        if (!isString(body.role)) {
          return new Response(
            JSON.stringify({ detail: "role parameter required and must be a string." }),
            { status: 400, headers: { "Content-Type": "application/json" } }
          );
        }
        const role = body.role.trim().toLowerCase();
        if (!role) {
          return new Response(
            JSON.stringify({ detail: "role parameter required." }),
            { status: 400, headers: { "Content-Type": "application/json" } }
          );
        }

        const { data: roleRows, error: roleErr } = await supabase
          .from("file_roles")
          .select("file_id, role")
          .eq("analysis_id", analysisId)
          .eq("role", role);

        if (roleErr) throw roleErr;
        const fileIds = (roleRows || []).map((r) => r.file_id).filter(isString);

        if (fileIds.length === 0) {
          return new Response(JSON.stringify({ role, files: [] }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }

        const { data: fileRows, error: fileErr } = await supabase
          .from("files")
          .select("id, path, lines, fan_in, fan_out")
          .eq("analysis_id", analysisId)
          .in("id", fileIds.slice(0, 200))
          .order("path", { ascending: true });

        if (fileErr) throw fileErr;
        return new Response(JSON.stringify({ role, files: fileRows || [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }

      case "neighbors": {
        if (!isString(body.filePath)) {
          return new Response(
            JSON.stringify({ detail: "filePath parameter required and must be a string." }),
            { status: 400, headers: { "Content-Type": "application/json" } }
          );
        }
        const filePath = body.filePath.trim().replace(/^\//, "");
        if (!filePath) {
          return new Response(
            JSON.stringify({ detail: "filePath parameter required." }),
            { status: 400, headers: { "Content-Type": "application/json" } }
          );
        }

        const { data: fileRow, error: fileErr } = await supabase
          .from("files")
          .select("id, path, lines, fan_in, fan_out")
          .eq("analysis_id", analysisId)
          .eq("path", filePath)
          .maybeSingle();

        if (fileErr) throw fileErr;
        if (!fileRow) {
          return new Response(
            JSON.stringify({ detail: `File '${filePath}' not found.` }),
            { status: 404, headers: { "Content-Type": "application/json" } }
          );
        }

        const [outRes, inRes] = await Promise.all([
          supabase
            .from("edges")
            .select("target_file_id, import_path, kind")
            .eq("analysis_id", analysisId)
            .eq("source_file_id", fileRow.id)
            .eq("is_resolved", true),
          supabase
            .from("edges")
            .select("source_file_id, import_path, kind")
            .eq("analysis_id", analysisId)
            .eq("target_file_id", fileRow.id)
            .eq("is_resolved", true),
        ]);

        const outIds = (outRes.data || []).map((e) => e.target_file_id).filter(isString);
        const inIds = (inRes.data || []).map((e) => e.source_file_id).filter(isString);

        const [depFiles, incomingFiles] = await Promise.all([
          outIds.length > 0
            ? supabase.from("files").select("path, lines").in("id", Array.from(new Set(outIds))).order("path", { ascending: true })
            : Promise.resolve({ data: [] }),
          inIds.length > 0
            ? supabase.from("files").select("path, lines").in("id", Array.from(new Set(inIds))).order("path", { ascending: true })
            : Promise.resolve({ data: [] }),
        ]);

        return new Response(
          JSON.stringify({
            file: fileRow.path,
            lines: fileRow.lines,
            fanOut: fileRow.fan_out,
            fanIn: fileRow.fan_in,
            dependencies: depFiles.data || [],
            dependents: incomingFiles.data || [],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      case "walk": {
        if (!isString(body.filePath)) {
          return new Response(
            JSON.stringify({ detail: "filePath parameter required and must be a string." }),
            { status: 400, headers: { "Content-Type": "application/json" } }
          );
        }
        const filePath = body.filePath.trim().replace(/^\//, "");
        if (!filePath) {
          return new Response(
            JSON.stringify({ detail: "filePath parameter required." }),
            { status: 400, headers: { "Content-Type": "application/json" } }
          );
        }

        if (body.direction !== undefined && !isString(body.direction)) {
          return new Response(
            JSON.stringify({ detail: "direction must be a string." }),
            { status: 400, headers: { "Content-Type": "application/json" } }
          );
        }

        const directionCandidate = isString(body.direction) ? body.direction : "dependencies";
        if (directionCandidate !== "dependencies" && directionCandidate !== "dependents") {
          return new Response(
            JSON.stringify({ detail: "direction must be 'dependencies' or 'dependents'." }),
            { status: 400, headers: { "Content-Type": "application/json" } }
          );
        }
        const direction: TraversalDirection = directionCandidate;
        const maxDepth = typeof body.maxDepth === "number" ? Math.min(Math.max(body.maxDepth, 1), 5) : 2;

        // Fetch all files and resolved edges with pagination to pass to transitiveWalk
        const fetchWalkFiles = async () => {
          const pageSize = 1000;
          let start = 0;
          const all: Array<{ id: string; path: string; lines: number | null; fan_in: number | null; fan_out: number | null }> = [];
          while (true) {
            const res = await supabase
              .from("files")
              .select("id, path, lines, fan_in, fan_out")
              .eq("analysis_id", analysisId)
              .range(start, start + pageSize - 1);
            if (res.error) throw res.error;
            const batch = res.data || [];
            all.push(...batch);
            if (batch.length < pageSize) break;
            start += pageSize;
          }
          return all;
        };

        const fetchEdges = async () => {
          const pageSize = 1000;
          let start = 0;
          const all: Array<{ source_file_id: string; target_file_id: string; is_resolved: boolean }> = [];
          while (true) {
            const res = await supabase
              .from("edges")
              .select("source_file_id, target_file_id, is_resolved")
              .eq("analysis_id", analysisId)
              .eq("is_resolved", true)
              .range(start, start + pageSize - 1);
            if (res.error) throw res.error;
            const batch = res.data || [];
            all.push(...batch);
            if (batch.length < pageSize) break;
            start += pageSize;
          }
          return all;
        };

        const [filesData, edgesData] = await Promise.all([
          fetchWalkFiles(),
          fetchEdges(),
        ]);

        const idToPath = new Map<string, string>();
        const parsedFiles: ParsedFile[] = filesData.map((f) => {
          idToPath.set(f.id, f.path);
          return {
            path: f.path,
            relativePath: f.path,
            folder: f.path.includes("/") ? f.path.substring(0, f.path.lastIndexOf("/")) : "",
            name: f.path.split("/").pop() || "",
            extension: f.path.includes(".") ? f.path.substring(f.path.lastIndexOf(".")) : "",
            lines: f.lines || 0,
            contentHash: "",
            fanIn: f.fan_in || 0,
            fanOut: f.fan_out || 0,
          };
        });

        const parsedEdges: ParsedEdge[] = edgesData
          .filter((e) => e.source_file_id && e.target_file_id)
          .map((e) => ({
            sourceFile: idToPath.get(e.source_file_id) || "",
            targetFile: idToPath.get(e.target_file_id) || null,
            importSpecifier: "",
            kind: "import" as const,
            isResolved: true,
          }))
          .filter((e) => Boolean(e.sourceFile && e.targetFile));

        // Call the canvas transitiveWalk pure function
        const walkResults = transitiveWalk(filePath, parsedEdges, parsedFiles, direction, maxDepth);

        return new Response(
          JSON.stringify({
            startFile: filePath,
            direction,
            maxDepth,
            results: walkResults.map((w) => ({
              path: w.file.path,
              depth: w.depth,
              lines: w.file.lines,
            })),
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      case "routes": {
        const { data: routes, error: routeErr } = await supabase
          .from("routes")
          .select("path, method, file_id")
          .eq("analysis_id", analysisId)
          .order("path", { ascending: true });

        if (routeErr) throw routeErr;

        const fileIds = Array.from(new Set((routes || []).map((r) => r.file_id).filter(isString)));
        const { data: files } = fileIds.length > 0
          ? await supabase.from("files").select("id, path").in("id", fileIds)
          : { data: [] };

        const idToPath = new Map<string, string>();
        for (const f of files || []) {
          idToPath.set(f.id, f.path);
        }

        const formatted = (routes || []).map((r) => ({
          path: r.path,
          method: (r.method || "GET").toUpperCase(),
          handler: idToPath.get(r.file_id) || "unknown",
        }));

        return new Response(JSON.stringify({ routes: formatted }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }

      default:
        return new Response(
          JSON.stringify({ detail: `Unknown action '${action}'.` }),
          { status: 400, headers: { "Content-Type": "application/json" } }
        );
    }
  } catch (err) {
    return new Response(
      JSON.stringify({ detail: `Error executing tool action: ${err instanceof Error ? err.message : String(err)}` }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}

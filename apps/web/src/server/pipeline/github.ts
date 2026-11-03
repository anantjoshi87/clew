/**
 * GitHub repository fetcher.
 *
 * Fetches public repositories as archive tarballs without requesting repo scope
 * or storing any token.
 * Extracts the archive to a directory using standard tar extraction.
 *
 * Pure server-side utility. Does not import UI or database client.
 */

import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { spawn } from "node:child_process";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

const GITHUB_API_TIMEOUT_MS = 15_000;
const GITHUB_TARBALL_TIMEOUT_MS = 60_000;

export interface RepoCoordinates {
  owner: string;
  repo: string;
}

export interface RepoMetadata {
  fullName: string;
  defaultBranch: string;
  description: string | null;
  commitSha: string;
}

/**
 * Parse a GitHub URL or "owner/repo" shorthand into owner and repo components.
 */
export function parseGitHubUrl(input: string): RepoCoordinates {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error("Repository URL cannot be empty");
  }

  // Handle https://github.com/owner/repo or http://... or git://...
  let cleaned = trimmed
    .replace(/^(?:https?:\/\/)?(?:www\.)?github\.com\//i, "")
    .replace(/\.git$/i, "");

  // Strip leading/trailing slashes
  cleaned = cleaned.replace(/^\/+|\/+$/g, "");

  // If a tree/branch was appended, strip it: owner/repo/tree/main -> owner/repo
  const parts = cleaned.split("/");
  if (parts.length >= 2 && parts[0] && parts[1]) {
    return {
      owner: parts[0],
      repo: parts[1],
    };
  }

  throw new Error(
    `Invalid GitHub repository URL: "${input}". Expected format: https://github.com/owner/repo or owner/repo`,
  );
}

/**
 * Fetch repository metadata and latest commit SHA for the default branch.
 * Does not require authorization token for public repositories.
 */
export async function fetchRepoMetadata(
  owner: string,
  repo: string,
): Promise<RepoMetadata> {
  const headers: HeadersInit = {
    "User-Agent": "clew-app",
    Accept: "application/vnd.github+json",
    // Add GitHub Token if available to avoid 60 req/hr rate limits:
    ...(process.env.GITHUB_TOKEN && {
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
    }),
  };

  const signal = AbortSignal.timeout(GITHUB_API_TIMEOUT_MS);

  // Fire both requests concurrently
  const [repoRes, commitsRes] = await Promise.all([
    fetch(`https://api.github.com/repos/${owner}/${repo}`, { headers, signal }),
    fetch(`https://api.github.com/repos/${owner}/${repo}/commits?per_page=1`, {
      headers,
      signal,
    }),
  ]);

  if (repoRes.status === 404) {
    throw new Error(`Repository "${owner}/${repo}" not found or is private.`);
  }

  if (!repoRes.ok) {
    throw new Error(
      `GitHub repo error (${repoRes.status}): ${repoRes.statusText}`,
    );
  }

  if (!commitsRes.ok) {
    throw new Error(
      `GitHub commits error (${commitsRes.status}): ${commitsRes.statusText}`,
    );
  }

  const [repoData, commitsData] = await Promise.all([
    repoRes.json() as Promise<{
      full_name?: string;
      default_branch?: string;
      description?: string | null;
    }>,
    commitsRes.json() as Promise<Array<{ sha: string }>>,
  ]);

  const latestCommit = commitsData[0]?.sha;
  if (!latestCommit) {
    throw new Error(`Could not determine commit SHA for "${owner}/${repo}"`);
  }

  return {
    fullName: repoData.full_name || `${owner}/${repo}`,
    defaultBranch: repoData.default_branch || "main",
    description: repoData.description ?? null,
    commitSha: latestCommit,
  };
}

/**
 * Fetch and extract the repository archive to a temporary directory.
 * Returns the path to the directory containing the unpacked repository files.
 */
export async function fetchAndExtractRepo(
  owner: string,
  repo: string,
  commitSha: string,
): Promise<{ extractDir: string; cleanup: () => Promise<void> }> {
  const extractDir = await fs.mkdtemp(
    path.join(os.tmpdir(), `clew-${owner}-${repo}-`),
  );

  const cleanup = async () => {
    try {
      await fs.rm(extractDir, { recursive: true, force: true });
    } catch (err) {
      console.error(`Failed to clean up temp dir ${extractDir}:`, err);
    }
  };

  try {
    const tarballUrl = `https://api.github.com/repos/${owner}/${repo}/tarball/${commitSha}`;
    const res = await fetch(tarballUrl, {
      headers: {
        "User-Agent": "clew-app",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(GITHUB_TARBALL_TIMEOUT_MS),
    });

    if (!res.ok || !res.body) {
      throw new Error(
        `Failed to download repository archive (${res.status}): ${res.statusText}`,
      );
    }

    const tarProc = spawn(
      "tar",
      ["-xz", "-C", extractDir, "--strip-components=1"],
      {
        stdio: ["pipe", "pipe", "pipe"],
      },
    );

    let stderr = "";
    tarProc.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8");
    });

    // Stream body to tar process using awaited pipeline coordinated with tar process exit
    const nodeStream = Readable.fromWeb(
      res.body as import("node:stream/web").ReadableStream,
    );

    let tarProcClosed = false;
    const tarExitPromise = new Promise<void>((resolve, reject) => {
      tarProc.on("close", (code) => {
        tarProcClosed = true;
        if (code === 0) {
          resolve();
        } else {
          reject(
            new Error(
              `Archive extraction failed with exit code ${code}: ${stderr.trim()}`,
            ),
          );
        }
      });
      tarProc.on("error", (err) => {
        tarProcClosed = true;
        reject(err);
      });
    });

    try {
      await Promise.all([pipeline(nodeStream, tarProc.stdin), tarExitPromise]);
    } catch (err) {
      if (!tarProcClosed) {
        tarProc.kill();
      }
      try {
        await tarExitPromise;
      } catch (tarErr) {
        throw tarErr;
      }
      throw err;
    }

    return { extractDir, cleanup };
  } catch (error) {
    await cleanup();
    throw error;
  }
}

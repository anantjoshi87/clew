export type AnalysisStatus =
  | "pending"
  | "parsing"
  | "analyzing"
  | "completed"
  | "failed";

export interface Project {
  id: string;
  name: string;
  repo_url: string;
  default_branch: string;
}

export interface AnalysisStats {
  files_count?: number;
  edges_count?: number;
  routes_count?: number;
  coverage_percent?: number;
  error?: string;
  [key: string]: unknown;
}

export type PipelineStage =
  | "fetch"
  | "select"
  | "parse"
  | "store"
  | "completed"
  | "failed";

export interface Analysis {
  id: string;
  project_id: string;
  organization_id: string;
  commit_sha: string | null;
  status: AnalysisStatus;
  stage?: PipelineStage | string | null;
  stage_message?: string | null;
  summary: string | null;
  stats: AnalysisStats;
  created_at: string;
  updated_at: string;
  projects?: Project | null;
}

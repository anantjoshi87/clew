-- Phase 2: Schema and row-level security
-- Eight tables: projects, analyses, files, edges, routes, explanations, file_roles, insights
-- Backed by an organizations table for foreign keys and cascading deletes.

-- Organizations
CREATE TABLE IF NOT EXISTS public.organizations (
  id text PRIMARY KEY,
  name text NOT NULL,
  slug text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Projects
CREATE TABLE IF NOT EXISTS public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id text NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  repo_url text NOT NULL,
  default_branch text NOT NULL DEFAULT 'main',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Analyses
CREATE TABLE IF NOT EXISTS public.analyses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  organization_id text NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  commit_sha text,
  status text NOT NULL CHECK (status IN ('pending', 'parsing', 'analyzing', 'completed', 'failed')),
  summary text,
  stats jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Files
CREATE TABLE IF NOT EXISTS public.files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  analysis_id uuid NOT NULL REFERENCES public.analyses(id) ON DELETE CASCADE,
  organization_id text NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  path text NOT NULL,
  name text NOT NULL,
  extension text,
  size_bytes integer,
  lines integer,
  fan_in integer NOT NULL DEFAULT 0,
  fan_out integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Edges
CREATE TABLE IF NOT EXISTS public.edges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  analysis_id uuid NOT NULL REFERENCES public.analyses(id) ON DELETE CASCADE,
  organization_id text NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  source_file_id uuid NOT NULL REFERENCES public.files(id) ON DELETE CASCADE,
  target_file_id uuid NOT NULL REFERENCES public.files(id) ON DELETE CASCADE,
  import_path text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('import', 'reexport', 'dynamic', 'require')),
  is_resolved boolean NOT NULL DEFAULT true,
  unresolved_reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Routes
CREATE TABLE IF NOT EXISTS public.routes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  analysis_id uuid NOT NULL REFERENCES public.analyses(id) ON DELETE CASCADE,
  organization_id text NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  file_id uuid NOT NULL REFERENCES public.files(id) ON DELETE CASCADE,
  path text NOT NULL,
  method text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Explanations
CREATE TABLE IF NOT EXISTS public.explanations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  analysis_id uuid NOT NULL REFERENCES public.analyses(id) ON DELETE CASCADE,
  organization_id text NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  file_id uuid NOT NULL REFERENCES public.files(id) ON DELETE CASCADE,
  content text NOT NULL,
  model text NOT NULL,
  hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- File Roles
CREATE TABLE IF NOT EXISTS public.file_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  analysis_id uuid NOT NULL REFERENCES public.analyses(id) ON DELETE CASCADE,
  organization_id text NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  file_id uuid NOT NULL REFERENCES public.files(id) ON DELETE CASCADE,
  role text NOT NULL,
  confidence real,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Insights
CREATE TABLE IF NOT EXISTS public.insights (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  analysis_id uuid NOT NULL REFERENCES public.analyses(id) ON DELETE CASCADE,
  organization_id text NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  kind text NOT NULL,
  title text NOT NULL,
  description text NOT NULL,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Foreign Key Indexes for fast JOINs and ON DELETE CASCADE
CREATE INDEX IF NOT EXISTS idx_projects_organization_id ON public.projects(organization_id);

CREATE INDEX IF NOT EXISTS idx_analyses_project_id ON public.analyses(project_id);
CREATE INDEX IF NOT EXISTS idx_analyses_organization_id ON public.analyses(organization_id);

CREATE INDEX IF NOT EXISTS idx_files_analysis_id ON public.files(analysis_id);
CREATE INDEX IF NOT EXISTS idx_files_organization_id ON public.files(organization_id);

CREATE INDEX IF NOT EXISTS idx_edges_analysis_id ON public.edges(analysis_id);
CREATE INDEX IF NOT EXISTS idx_edges_organization_id ON public.edges(organization_id);
CREATE INDEX IF NOT EXISTS idx_edges_source_file_id ON public.edges(source_file_id);
CREATE INDEX IF NOT EXISTS idx_edges_target_file_id ON public.edges(target_file_id);

CREATE INDEX IF NOT EXISTS idx_routes_analysis_id ON public.routes(analysis_id);
CREATE INDEX IF NOT EXISTS idx_routes_organization_id ON public.routes(organization_id);
CREATE INDEX IF NOT EXISTS idx_routes_file_id ON public.routes(file_id);

CREATE INDEX IF NOT EXISTS idx_explanations_analysis_id ON public.explanations(analysis_id);
CREATE INDEX IF NOT EXISTS idx_explanations_organization_id ON public.explanations(organization_id);
CREATE INDEX IF NOT EXISTS idx_explanations_file_id ON public.explanations(file_id);

CREATE INDEX IF NOT EXISTS idx_file_roles_analysis_id ON public.file_roles(analysis_id);
CREATE INDEX IF NOT EXISTS idx_file_roles_organization_id ON public.file_roles(organization_id);
CREATE INDEX IF NOT EXISTS idx_file_roles_file_id ON public.file_roles(file_id);

CREATE INDEX IF NOT EXISTS idx_insights_analysis_id ON public.insights(analysis_id);
CREATE INDEX IF NOT EXISTS idx_insights_organization_id ON public.insights(organization_id);

-- Enable and force RLS on all tables
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizations FORCE ROW LEVEL SECURITY;

ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects FORCE ROW LEVEL SECURITY;

ALTER TABLE public.analyses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analyses FORCE ROW LEVEL SECURITY;

ALTER TABLE public.files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.files FORCE ROW LEVEL SECURITY;

ALTER TABLE public.edges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.edges FORCE ROW LEVEL SECURITY;

ALTER TABLE public.routes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.routes FORCE ROW LEVEL SECURITY;

ALTER TABLE public.explanations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.explanations FORCE ROW LEVEL SECURITY;

ALTER TABLE public.file_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.file_roles FORCE ROW LEVEL SECURITY;

ALTER TABLE public.insights ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.insights FORCE ROW LEVEL SECURITY;

-- Database policies reading the organization claim off the auth token
CREATE POLICY "organizations_isolation" ON public.organizations
  FOR ALL
  TO authenticated
  USING (id = coalesce((SELECT auth.jwt())->>'org_id', (SELECT auth.jwt())->'o'->>'id'))
  WITH CHECK (id = coalesce((SELECT auth.jwt())->>'org_id', (SELECT auth.jwt())->'o'->>'id'));

CREATE POLICY "projects_isolation" ON public.projects
  FOR ALL
  TO authenticated
  USING (organization_id = coalesce((SELECT auth.jwt())->>'org_id', (SELECT auth.jwt())->'o'->>'id'))
  WITH CHECK (organization_id = coalesce((SELECT auth.jwt())->>'org_id', (SELECT auth.jwt())->'o'->>'id'));

CREATE POLICY "analyses_isolation" ON public.analyses
  FOR ALL
  TO authenticated
  USING (organization_id = coalesce((SELECT auth.jwt())->>'org_id', (SELECT auth.jwt())->'o'->>'id'))
  WITH CHECK (organization_id = coalesce((SELECT auth.jwt())->>'org_id', (SELECT auth.jwt())->'o'->>'id'));

CREATE POLICY "files_isolation" ON public.files
  FOR ALL
  TO authenticated
  USING (organization_id = coalesce((SELECT auth.jwt())->>'org_id', (SELECT auth.jwt())->'o'->>'id'))
  WITH CHECK (organization_id = coalesce((SELECT auth.jwt())->>'org_id', (SELECT auth.jwt())->'o'->>'id'));

CREATE POLICY "edges_isolation" ON public.edges
  FOR ALL
  TO authenticated
  USING (organization_id = coalesce((SELECT auth.jwt())->>'org_id', (SELECT auth.jwt())->'o'->>'id'))
  WITH CHECK (organization_id = coalesce((SELECT auth.jwt())->>'org_id', (SELECT auth.jwt())->'o'->>'id'));

CREATE POLICY "routes_isolation" ON public.routes
  FOR ALL
  TO authenticated
  USING (organization_id = coalesce((SELECT auth.jwt())->>'org_id', (SELECT auth.jwt())->'o'->>'id'))
  WITH CHECK (organization_id = coalesce((SELECT auth.jwt())->>'org_id', (SELECT auth.jwt())->'o'->>'id'));

CREATE POLICY "explanations_isolation" ON public.explanations
  FOR ALL
  TO authenticated
  USING (organization_id = coalesce((SELECT auth.jwt())->>'org_id', (SELECT auth.jwt())->'o'->>'id'))
  WITH CHECK (organization_id = coalesce((SELECT auth.jwt())->>'org_id', (SELECT auth.jwt())->'o'->>'id'));

CREATE POLICY "file_roles_isolation" ON public.file_roles
  FOR ALL
  TO authenticated
  USING (organization_id = coalesce((SELECT auth.jwt())->>'org_id', (SELECT auth.jwt())->'o'->>'id'))
  WITH CHECK (organization_id = coalesce((SELECT auth.jwt())->>'org_id', (SELECT auth.jwt())->'o'->>'id'));

CREATE POLICY "insights_isolation" ON public.insights
  FOR ALL
  TO authenticated
  USING (organization_id = coalesce((SELECT auth.jwt())->>'org_id', (SELECT auth.jwt())->'o'->>'id'))
  WITH CHECK (organization_id = coalesce((SELECT auth.jwt())->>'org_id', (SELECT auth.jwt())->'o'->>'id'));

-- Grants to authenticated role
GRANT ALL ON TABLE public.organizations TO authenticated;
GRANT ALL ON TABLE public.projects TO authenticated;
GRANT ALL ON TABLE public.analyses TO authenticated;
GRANT ALL ON TABLE public.files TO authenticated;
GRANT ALL ON TABLE public.edges TO authenticated;
GRANT ALL ON TABLE public.routes TO authenticated;
GRANT ALL ON TABLE public.explanations TO authenticated;
GRANT ALL ON TABLE public.file_roles TO authenticated;
GRANT ALL ON TABLE public.insights TO authenticated;

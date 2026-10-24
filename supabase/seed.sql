-- Seed data for Clew (Phase 2)
-- Two organizations corresponding to Clerk development organizations:
-- 1. Anant's Team (org_3L8nbA0Zfqrdq4dNOdVvC4KWChh)
-- 2. Acme Labs (org_3L9F6KgL2bqII90ttew689uxvzs)

INSERT INTO public.organizations (id, name, slug)
VALUES
  ('org_3L8nbA0Zfqrdq4dNOdVvC4KWChh', 'Anant''s Team', 'anant-1792844630629832186'),
  ('org_3L9F6KgL2bqII90ttew689uxvzs', 'Acme Labs', 'acme-labs-1792858199318941852')
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  updated_at = now();

-- Projects for Anant's Team
INSERT INTO public.projects (id, organization_id, name, repo_url, default_branch)
VALUES
  ('11111111-1111-1111-1111-111111111111', 'org_3L8nbA0Zfqrdq4dNOdVvC4KWChh', 'facebook/react', 'https://github.com/facebook/react', 'main'),
  ('22222222-2222-2222-2222-222222222222', 'org_3L8nbA0Zfqrdq4dNOdVvC4KWChh', 'vercel/next.js', 'https://github.com/vercel/next.js', 'canary'),
  ('33333333-3333-3333-3333-333333333333', 'org_3L8nbA0Zfqrdq4dNOdVvC4KWChh', 'tailwindlabs/tailwindcss', 'https://github.com/tailwindlabs/tailwindcss', 'main')
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  repo_url = EXCLUDED.repo_url,
  default_branch = EXCLUDED.default_branch,
  updated_at = now();

-- Analyses for Anant's Team
INSERT INTO public.analyses (id, project_id, organization_id, commit_sha, status, summary, stats)
VALUES
  (
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    '11111111-1111-1111-1111-111111111111',
    'org_3L8nbA0Zfqrdq4dNOdVvC4KWChh',
    'b19a3c2',
    'completed',
    'The library for web and native user interfaces',
    '{"files_count": 452, "edges_count": 1280, "routes_count": 0, "coverage_percent": 98.4}'::jsonb
  ),
  (
    'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
    '22222222-2222-2222-2222-222222222222',
    'org_3L8nbA0Zfqrdq4dNOdVvC4KWChh',
    'f78de19',
    'analyzing',
    'The React Framework for the Web',
    '{"files_count": 1240, "edges_count": 3810, "routes_count": 48, "coverage_percent": 92.1}'::jsonb
  ),
  (
    'cccccccc-cccc-cccc-cccc-cccccccccccc',
    '33333333-3333-3333-3333-333333333333',
    'org_3L8nbA0Zfqrdq4dNOdVvC4KWChh',
    '4a12ec8',
    'failed',
    'A utility-first CSS framework for rapid UI development',
    '{"files_count": 0, "edges_count": 0, "error": "Parser timeout on circular dependencies"}'::jsonb
  )
ON CONFLICT (id) DO UPDATE SET
  status = EXCLUDED.status,
  summary = EXCLUDED.summary,
  stats = EXCLUDED.stats,
  updated_at = now();

-- Projects for Acme Labs
INSERT INTO public.projects (id, organization_id, name, repo_url, default_branch)
VALUES
  ('44444444-4444-4444-4444-444444444444', 'org_3L9F6KgL2bqII90ttew689uxvzs', 'expressjs/express', 'https://github.com/expressjs/express', 'master'),
  ('55555555-5555-5555-5555-555555555555', 'org_3L9F6KgL2bqII90ttew689uxvzs', 'trpc/trpc', 'https://github.com/trpc/trpc', 'main')
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  repo_url = EXCLUDED.repo_url,
  default_branch = EXCLUDED.default_branch,
  updated_at = now();

-- Analyses for Acme Labs
INSERT INTO public.analyses (id, project_id, organization_id, commit_sha, status, summary, stats)
VALUES
  (
    'dddddddd-dddd-dddd-dddd-dddddddddddd',
    '44444444-4444-4444-4444-444444444444',
    'org_3L9F6KgL2bqII90ttew689uxvzs',
    '3c4d5e6',
    'completed',
    'Fast, unopinionated, minimalist web framework for node',
    '{"files_count": 88, "edges_count": 210, "routes_count": 12, "coverage_percent": 100.0}'::jsonb
  ),
  (
    'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee',
    '55555555-5555-5555-5555-555555555555',
    'org_3L9F6KgL2bqII90ttew689uxvzs',
    '9a8b7c6',
    'pending',
    'Move Fast and Break Nothing. End-to-end typesafe APIs made easy.',
    '{"files_count": 0, "edges_count": 0}'::jsonb
  )
ON CONFLICT (id) DO UPDATE SET
  status = EXCLUDED.status,
  summary = EXCLUDED.summary,
  stats = EXCLUDED.stats,
  updated_at = now();

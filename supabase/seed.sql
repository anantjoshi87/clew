-- Seed data for Clew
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

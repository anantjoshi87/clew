-- Migration: get_analysis_graph RPC to load all files, edges, routes, and roles in a single query
-- Bypasses PostgREST default max-rows limit while strictly enforcing RLS with SECURITY INVOKER

CREATE OR REPLACE FUNCTION public.get_analysis_graph(p_analysis_id uuid)
RETURNS jsonb
SECURITY INVOKER
SET search_path = ''
LANGUAGE plpgsql
AS $$
DECLARE
  v_result jsonb;
BEGIN
  SELECT jsonb_build_object(
    'files', (
      SELECT coalesce(jsonb_agg(f), '[]'::jsonb) FROM (
        SELECT id, path, name, extension, lines, fan_in, fan_out
        FROM public.files
        WHERE analysis_id = p_analysis_id
      ) f
    ),
    'edges', (
      SELECT coalesce(jsonb_agg(e), '[]'::jsonb) FROM (
        SELECT id, source_file_id, target_file_id, import_path, kind, is_resolved, unresolved_reason
        FROM public.edges
        WHERE analysis_id = p_analysis_id
      ) e
    ),
    'routes', (
      SELECT coalesce(jsonb_agg(r), '[]'::jsonb) FROM (
        SELECT id, file_id, path, method
        FROM public.routes
        WHERE analysis_id = p_analysis_id
      ) r
    ),
    'file_roles', (
      SELECT coalesce(jsonb_agg(fr), '[]'::jsonb) FROM (
        SELECT id, file_id, role
        FROM public.file_roles
        WHERE analysis_id = p_analysis_id
      ) fr
    )
  ) INTO v_result;

  RETURN v_result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_analysis_graph(uuid) TO authenticated;

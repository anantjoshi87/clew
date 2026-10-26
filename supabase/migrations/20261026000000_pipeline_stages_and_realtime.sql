-- Phase 7: Pipeline stages, edge target nullability, and Realtime broadcast trigger
-- 1. Make edges.target_file_id nullable for unresolved/external edges
ALTER TABLE public.edges ALTER COLUMN target_file_id DROP NOT NULL;

-- 2. Add stage and stage_message to analyses for progress tracking
ALTER TABLE public.analyses
  ADD COLUMN IF NOT EXISTS stage text,
  ADD COLUMN IF NOT EXISTS stage_message text;

-- 3. Broadcast function triggered on analyses stage/message/status updates
CREATE OR REPLACE FUNCTION public.broadcast_analysis_progress()
RETURNS trigger
SECURITY DEFINER
SET search_path = ''
LANGUAGE plpgsql
AS $$
BEGIN
  IF (
    TG_OP = 'INSERT' OR
    NEW.stage IS DISTINCT FROM OLD.stage OR
    NEW.stage_message IS DISTINCT FROM OLD.stage_message OR
    NEW.status IS DISTINCT FROM OLD.status
  ) THEN
    PERFORM realtime.send(
      jsonb_build_object(
        'stage', NEW.stage,
        'message', NEW.stage_message,
        'status', NEW.status
      ),
      'progress',
      'analysis:' || NEW.id::text,
      true
    );
  END IF;
  RETURN NEW;
END;
$$;

-- 4. Trigger on analyses
DROP TRIGGER IF EXISTS trg_analysis_broadcast_progress ON public.analyses;
CREATE TRIGGER trg_analysis_broadcast_progress
AFTER INSERT OR UPDATE ON public.analyses
FOR EACH ROW
EXECUTE FUNCTION public.broadcast_analysis_progress();

-- 5. Realtime Authorization policy on realtime.messages
-- Authorizes authenticated users belonging to the analysis organization to subscribe to analysis:<id>
DROP POLICY IF EXISTS "analyses_broadcast_isolation" ON realtime.messages;
CREATE POLICY "analyses_broadcast_isolation"
ON realtime.messages
FOR SELECT
TO authenticated
USING (
  realtime.messages.extension = 'broadcast'
  AND EXISTS (
    SELECT 1 FROM public.analyses a
    WHERE ('analysis:' || a.id::text) = (SELECT realtime.topic())
      AND a.organization_id = coalesce((SELECT auth.jwt())->>'org_id', (SELECT auth.jwt())->'o'->>'id')
  )
);

-- 6. Enforce "One analysis per repository"
ALTER TABLE public.analyses ADD CONSTRAINT analyses_project_id_key UNIQUE (project_id);
ALTER TABLE public.projects ADD CONSTRAINT projects_org_repo_url_key UNIQUE (organization_id, repo_url);

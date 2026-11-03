-- Migration: Make explanations.file_id nullable to support persistent folder explanations
ALTER TABLE public.explanations ALTER COLUMN file_id DROP NOT NULL;


-- Wisdom Personal OS — Cleanup SQL to retire YouTube Scripts & Vision Studio
-- Run in Supabase Dashboard -> SQL Editor (or via `npx supabase db query --remote`)

DROP TABLE IF EXISTS public.vision_edges CASCADE;
DROP TABLE IF EXISTS public.vision_nodes CASCADE;
DROP TABLE IF EXISTS public.vision_boards CASCADE;
DROP TABLE IF EXISTS public.youtube_scripts CASCADE;

-- Optional: drop unused foreign-reference column on manifest_entries
ALTER TABLE public.manifest_entries DROP COLUMN IF EXISTS linked_vision_node_id;

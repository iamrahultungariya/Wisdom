-- Wisdom Personal OS — Cleanup SQL to remove Market, Habits, Schedule, Manifest & Calendar
-- Run in Supabase Dashboard -> SQL Editor (or via `npx supabase db query --remote`)

-- Market tables
DROP TABLE IF EXISTS public.market_alerts CASCADE;
DROP TABLE IF EXISTS public.market_rebalances CASCADE;
DROP TABLE IF EXISTS public.market_picks CASCADE;
DROP TABLE IF EXISTS public.market_history CASCADE;
DROP TABLE IF EXISTS public.market_snapshots CASCADE;

-- Habits tables
DROP TABLE IF EXISTS public.habit_logs CASCADE;
DROP TABLE IF EXISTS public.habits CASCADE;

-- Schedule & Calendar tables
DROP TABLE IF EXISTS public.schedule_blocks CASCADE;
DROP TABLE IF EXISTS public.calendar_plans CASCADE;

-- Manifest tables
DROP TABLE IF EXISTS public.affirmations CASCADE;
DROP TABLE IF EXISTS public.manifest_entries CASCADE;

-- Optional: drop unused link column on transactions (was referencing calendar_plans)
ALTER TABLE public.transactions DROP COLUMN IF EXISTS linked_plan_id;

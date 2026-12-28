-- ============================================================================
-- Wisdom Personal OS — MEGA CLEANUP SQL
-- Drops ALL tables, ALL data, and scheduled reminder cron job.
--
-- ⚠️ WARNING: THIS IS IRREVERSIBLE!
-- Run ONLY after users have downloaded their data backups.
-- Paste into: Supabase Dashboard -> SQL Editor -> Run
-- ============================================================================

BEGIN;

-- 1. Unschedule pg_cron reminder job (safe if pg_cron isn't enabled)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule('wisdom-send-due-reminders')
    WHERE EXISTS (
      SELECT 1 FROM cron.job WHERE jobname = 'wisdom-send-due-reminders'
    );
  END IF;
EXCEPTION
  WHEN undefined_table OR undefined_function OR insufficient_privilege THEN
    NULL;
END $$;

-- 2. Drop Market module tables
DROP TABLE IF EXISTS public.market_alerts CASCADE;
DROP TABLE IF EXISTS public.market_rebalances CASCADE;
DROP TABLE IF EXISTS public.market_picks CASCADE;
DROP TABLE IF EXISTS public.market_history CASCADE;
DROP TABLE IF EXISTS public.market_snapshots CASCADE;

-- 3. Drop Vision Studio tables
DROP TABLE IF EXISTS public.vision_edges CASCADE;
DROP TABLE IF EXISTS public.vision_nodes CASCADE;
DROP TABLE IF EXISTS public.vision_boards CASCADE;

-- 4. Drop Manifest module tables
DROP TABLE IF EXISTS public.affirmations CASCADE;
DROP TABLE IF EXISTS public.manifest_entries CASCADE;

-- 5. Drop Habits module tables
DROP TABLE IF EXISTS public.habit_logs CASCADE;
DROP TABLE IF EXISTS public.habits CASCADE;

-- 6. Drop Schedule & Calendar module tables
DROP TABLE IF EXISTS public.schedule_blocks CASCADE;
DROP TABLE IF EXISTS public.calendar_plans CASCADE;

-- 7. Drop Money module tables
DROP TABLE IF EXISTS public.transactions CASCADE;
DROP TABLE IF EXISTS public.money_categories CASCADE;

-- 8. Drop Creator / YouTube Scripts / Watch Later tables
DROP TABLE IF EXISTS public.youtube_scripts CASCADE;
DROP TABLE IF EXISTS public.watch_later_items CASCADE;
DROP TABLE IF EXISTS public.watch_later_playlists CASCADE;
DROP TABLE IF EXISTS public.posts CASCADE;
DROP TABLE IF EXISTS public.social_accounts CASCADE;

-- 9. Drop Push Notification subscriptions
DROP TABLE IF EXISTS public.push_subscriptions CASCADE;

COMMIT;

-- ============================================================================
-- OPTIONAL: Delete ALL auth users (ONLY run if you want to wipe logins too)
-- WARNING: Users will NO LONGER be able to log in after this!
-- ============================================================================
-- DELETE FROM auth.users;

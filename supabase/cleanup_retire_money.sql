-- Wisdom Personal OS — Cleanup SQL to remove Money tables
-- Run in Supabase Dashboard -> SQL Editor

DROP TABLE IF EXISTS public.transactions CASCADE;
DROP TABLE IF EXISTS public.money_categories CASCADE;

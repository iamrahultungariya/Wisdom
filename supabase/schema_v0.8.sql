-- Wisdom Personal OS — Supabase Schema v0.8 (Web Push Reminder Notifications)
-- Run this in your Supabase SQL Editor (Dashboard -> SQL Editor -> New Query).
-- Safe to run on existing v0.7 databases (idempotent).

-- ============================================================================
-- 1. REMINDER COLUMNS ON SCHEDULE_BLOCKS
-- ============================================================================
alter table public.schedule_blocks add column if not exists reminder_at bigint;
alter table public.schedule_blocks add column if not exists reminder_minutes_before integer;
alter table public.schedule_blocks add column if not exists reminder_sent boolean not null default false;

create index if not exists idx_schedule_blocks_due_reminders
  on public.schedule_blocks (reminder_at)
  where reminder_at is not null and reminder_sent = false and completed = false and deleted_at is null;

-- ============================================================================
-- 2. PUSH SUBSCRIPTIONS (Web Push / VAPID)
-- ============================================================================
create table if not exists public.push_subscriptions (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at bigint not null default (extract(epoch from now()) * 1000)::bigint,
  updated_at bigint not null default (extract(epoch from now()) * 1000)::bigint
);

create index if not exists idx_push_subscriptions_user
  on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;

drop policy if exists "Users manage own push_subscriptions" on public.push_subscriptions;
create policy "Users manage own push_subscriptions"
  on public.push_subscriptions for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ============================================================================
-- 3. PG_CRON SCHEDULE (Runs send-due-reminders every minute)
-- ============================================================================
-- Enable pg_cron & pg_net (if not already enabled in Dashboard -> Database -> Extensions).
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'wisdom-send-due-reminders',
  '* * * * *',
  $$
  select net.http_post(
    url := 'https://zmkcdmvercfujdmqevrh.supabase.co/functions/v1/send-due-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer <YOUR_SUPABASE_SECRET_KEY>'
    ),
    body := '{}'::jsonb
  );
  $$
);

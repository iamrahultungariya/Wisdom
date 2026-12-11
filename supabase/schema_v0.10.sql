-- WisDom v0.10 Migration
-- Cross-module linking columns on schedule_blocks

alter table public.schedule_blocks
  add column if not exists linked_plan_id text,
  add column if not exists linked_watch_later_id text,
  add column if not exists linked_post_id text;

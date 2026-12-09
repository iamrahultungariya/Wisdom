-- WisDom v0.9 Migration
-- Allow X ('x') and Pinterest ('pinterest') in watch_later_items.platform

alter table public.watch_later_items
  drop constraint if exists watch_later_items_platform_check;

alter table public.watch_later_items
  add constraint watch_later_items_platform_check
  check (platform in ('youtube', 'instagram', 'x', 'pinterest'));

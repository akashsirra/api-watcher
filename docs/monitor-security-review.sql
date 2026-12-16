-- REVIEW ONLY. Apply after the four unfinished uptime functions are paused.
-- Retains all monitor and history data. Changelog tables are unchanged.
begin;
alter table public.monitors enable row level security;
alter table public.uptime_checks enable row level security;
drop policy if exists "public can read enabled monitors" on public.monitors;
drop policy if exists "public can read uptime checks" on public.uptime_checks;
drop policy if exists "users can update own monitors" on public.monitors;
drop policy if exists "users can delete own monitors" on public.monitors;
revoke all privileges on table public.monitors, public.uptime_checks from public, anon, authenticated;
grant select (id, slug, name, enabled, last_checked_at, last_status, last_latency_ms, created_at, user_id) on public.monitors to authenticated;
grant select (id, monitor_id, checked_at, ok, status_code, latency_ms) on public.uptime_checks to authenticated;
drop policy if exists "users can read own uptime checks" on public.uptime_checks;
create policy "users can read own uptime checks" on public.uptime_checks for select to authenticated using (
  exists (select 1 from public.monitors m where m.id = monitor_id and m.user_id = (select auth.uid()))
);
commit;

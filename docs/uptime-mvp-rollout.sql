-- Review before production application. No existing rows are deleted.
begin;
alter table public.monitors enable row level security;
alter table public.uptime_checks enable row level security;
drop policy if exists "public can read enabled monitors" on public.monitors;
drop policy if exists "public can read uptime checks" on public.uptime_checks;
drop policy if exists "users can update own monitors" on public.monitors;
drop policy if exists "users can delete own monitors" on public.monitors;
revoke all privileges on table public.monitors,public.uptime_checks from public,anon,authenticated;
grant select(id,slug,name,enabled,last_checked_at,last_status,last_latency_ms,created_at,user_id) on public.monitors to authenticated;
grant select(id,monitor_id,checked_at,ok,status_code,latency_ms) on public.uptime_checks to authenticated;
drop policy if exists "users can read own uptime checks" on public.uptime_checks;
create policy "users can read own uptime checks" on public.uptime_checks for select to authenticated using (
  exists(select 1 from public.monitors m where m.id=monitor_id and m.user_id=(select auth.uid()))
);
-- Dedicated public service monitors. Abort on conflicting slugs instead of
-- silently taking over any existing row.
insert into public.monitors(slug,name,url,method,expected_status,timeout_ms,headers_json,body,enabled,user_id)
values ('ash-portfolio','Akash portfolio','https://akashsirra.github.io/','GET',200,10000,'{}'::jsonb,null,true,null),
('forgeai-web','ForgeAI','https://forgeai-dun.vercel.app/','GET',200,10000,'{}'::jsonb,null,true,null);
create index if not exists uptime_checks_monitor_checked_idx on public.uptime_checks(monitor_id,checked_at desc);
create or replace function public.record_approved_uptime_check(
  p_monitor_id bigint,p_checked_at timestamptz,p_ok boolean,p_status_code integer,p_latency_ms integer,p_error text
) returns void language plpgsql security invoker set search_path='' as $$
declare m public.monitors%rowtype;
begin
  select * into m from public.monitors where id=p_monitor_id for update;
  if not found or m.slug not in ('ash-portfolio','forgeai-web') or not m.enabled or m.user_id is not null then
    raise exception 'Monitor not approved';
  end if;
  if p_checked_at is null or p_ok is null or p_latency_ms is null or p_latency_ms<0 or p_latency_ms>30000
     or (p_status_code is not null and p_status_code not between 100 and 599)
     or p_ok is distinct from coalesce(p_status_code=200,false)
     or (p_error is not null and p_error<>'request_failed') then raise exception 'Invalid result'; end if;
  insert into public.uptime_checks(monitor_id,checked_at,ok,status_code,latency_ms,error)
  values(p_monitor_id,p_checked_at,p_ok,p_status_code,p_latency_ms,p_error);
  update public.monitors set last_checked_at=p_checked_at,last_status=case when p_ok then 'up' else 'down' end,last_latency_ms=p_latency_ms
  where id=p_monitor_id and (last_checked_at is null or last_checked_at<=p_checked_at);
end; $$;
revoke all on function public.record_approved_uptime_check(bigint,timestamptz,boolean,integer,integer,text) from public,anon,authenticated;
grant execute on function public.record_approved_uptime_check(bigint,timestamptz,boolean,integer,integer,text) to service_role;
commit;

begin;
create or replace function public.watcher_recent_changes()
returns jsonb language sql stable security invoker set search_path='' as $$
  select coalesce(jsonb_agg(to_jsonb(c) order by c.detected_at desc, c.id desc),'[]'::jsonb)
  from (
    select id,source_id,detected_at,previous_hash,current_hash,
      case when char_length(summary)>1200 then left(summary,1199)||'…' else summary end as summary,url
    from public.changes order by detected_at desc,id desc limit 100
  ) c;
$$;
revoke all on function public.watcher_recent_changes() from public,anon,authenticated;
grant execute on function public.watcher_recent_changes() to service_role;
commit;

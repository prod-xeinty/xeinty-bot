-- One impression per Telegram account. Only aggregate counts go to clients.
create table public.discovery_activity (
  request_id uuid references public.music_requests(id) on delete cascade,
  viewer bigint not null,
  liked boolean not null default false,
  primary key (request_id, viewer)
);
alter table public.discovery_activity enable row level security;
revoke all on public.discovery_activity from public, anon, authenticated;
grant select,insert,update on public.discovery_activity to service_role;

create function public.request_activity(actor bigint, ids uuid[], event text)
returns table(id uuid, views bigint, likes bigint, liked boolean)
language plpgsql set search_path = '' as $$
begin
  if cardinality(ids) > 20 then return; end if;
  if event = 'view' then
    insert into public.discovery_activity(request_id,viewer)
    select r.id,actor from public.music_requests r
    where r.id=any(ids) and not r.closed and r.owner_id<>actor
    on conflict do nothing;
  elsif event in ('like','unlike') and cardinality(ids)=1 then
    insert into public.discovery_activity(request_id,viewer,liked)
    select r.id,actor,event='like' from public.music_requests r
    where r.id=any(ids) and not r.closed and r.owner_id<>actor
    on conflict(request_id,viewer) do update set liked=excluded.liked;
  end if;
  return query
    select r.id,count(a.viewer),count(*) filter(where a.liked),
      coalesce(bool_or(a.viewer=actor and a.liked),false)
    from public.music_requests r left join public.discovery_activity a on a.request_id=r.id
    where r.id=any(ids) and (not r.closed or r.owner_id=actor or exists (
      select 1 from public.music_replies s where s.request_id=r.id and s.sender=actor))
    group by r.id;
end $$;
revoke all on function public.request_activity(bigint,uuid[],text) from public,anon,authenticated;
grant execute on function public.request_activity(bigint,uuid[],text) to service_role;
notify pgrst, 'reload schema';

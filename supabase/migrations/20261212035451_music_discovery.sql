-- All calls go through beats after validation of Telegram initData.
create table public.music_requests (
  id uuid primary key default gen_random_uuid(),
  owner_id bigint not null,
  username text not null,
  kind text not null check (kind in ('beat','loop')),
  title text not null check (length(trim(title)) between 1 and 90),
  details text not null check (length(details) <= 600),
  refs text not null check (length(refs) <= 500),
  budget text not null check (length(budget) <= 60),
  created_at timestamptz not null default now(),
  closed boolean not null default false
);
create index music_open on public.music_requests(created_at desc) where not closed;
create index music_mine on public.music_requests(owner_id,created_at desc);

create table public.music_replies (
  request_id uuid references public.music_requests on delete cascade,
  beat_id uuid references public.beats on delete cascade,
  sender bigint not null,
  username text not null,
  created_at timestamptz not null default now(),
  primary key(request_id,beat_id)
);
create index music_sender on public.music_replies(sender,request_id);
create index music_reply_track on public.music_replies(beat_id);

-- A public profile alone does not grant discovery opt-in.
create table public.music_listings (
  beat_id uuid primary key references public.beats on delete cascade,
  kind text not null check (kind in ('beat','loop')),
  refs text not null check (length(refs) <= 500),
  created_at timestamptz not null default now()
);
alter table public.music_requests enable row level security;
alter table public.music_replies enable row level security;
alter table public.music_listings enable row level security;
revoke all on public.music_requests, public.music_replies, public.music_listings from public,anon,authenticated;
grant select,insert,update on public.music_requests to service_role;
grant select,insert,delete on public.music_replies to service_role;
grant select,insert,update,delete on public.music_listings to service_role;

create view public.discovery_audio with (security_invoker=true) as
select b.id,b.telegram_user_id as owner_id,b.created_at,b.is_loop_source,
  case when b.bpm ~ '^[0-9]{1,3}$' then b.bpm::int end as tempo,
  jsonb_build_object('id',b.id,'title',b.title,'bpm',b.bpm,'key',b.musical_key,'tags',b.tags,
    'slug',p.slug,'name',p.display_name,'artwork',b.profile_cover_public and b.cover_path is not null) as track
from public.beats b join public.producer_profiles p using(telegram_user_id)
where p.published and b.listed_on_profile and b.profile_audio_public and not b.sold_exclusive
  and (b.audio_path is not null or b.telegram_source_message_id is not null);
revoke all on public.discovery_audio from public,anon,authenticated;
grant select on public.discovery_audio to service_role;

create function public.discovery_read(actor bigint, params jsonb)
returns setof jsonb language plpgsql stable set search_path = public, pg_temp as $$
declare
  mode text := params->>'mode';
  term text := lower(trim(coalesce(params->>'query','')));
  category text := coalesce(params->>'kind','');
  skip_rows int := greatest(0,(params->>'offset')::int);
begin
  if mode in ('feed','mine','sent') then
    return query
    select (to_jsonb(r) - 'owner_id') || jsonb_build_object('mine',r.owner_id=actor,
      'total',(select count(*) from music_replies s join discovery_audio a on a.id=s.beat_id where s.request_id=r.id),
      'sent',exists(select from music_replies s where s.request_id=r.id and s.sender=actor))
    from music_requests r
    where ((mode='feed' and not r.closed) or (mode='mine' and r.owner_id=actor)
      or (mode='sent' and exists(select from music_replies s where s.request_id=r.id and s.sender=actor)))
      and category in ('',r.kind)
      and strpos(lower(concat_ws(' ',r.title,r.details,r.refs,r.username)),term)>0
    order by r.created_at desc,r.id limit 21 offset skip_rows;
  elsif mode='replies' then
    return query
    select a.track || jsonb_build_object('sender',s.username,'own',s.sender=actor)
    from music_replies s join music_requests r on r.id=s.request_id
    join discovery_audio a on a.id=s.beat_id and a.owner_id=s.sender
    where r.id=(params->>'request')::uuid and (r.owner_id=actor or s.sender=actor)
    order by s.created_at desc,s.beat_id limit 21 offset skip_rows;
  elsif mode in ('catalog','manage','pick') then
    return query
    select a.track || jsonb_build_object('listed',l.beat_id is not null,
      'kind',coalesce(l.kind,case when a.is_loop_source then 'loop' else 'beat' end),'refs',coalesce(l.refs,''))
    from discovery_audio a left join music_listings l on a.id=l.beat_id
    where ((mode='catalog' and l.beat_id is not null and category in ('',l.kind))
      or (mode in ('manage','pick') and a.owner_id=actor))
      and (mode<>'pick' or not exists(select from music_replies s where s.beat_id=a.id and s.request_id=(params->>'request')::uuid))
      and (coalesce(params->>'key','') in ('',a.track->>'key'))
      and (params->>'min' is null or a.tempo >= (params->>'min')::int)
      and (params->>'max' is null or a.tempo <= (params->>'max')::int)
      and not exists (
        select from regexp_split_to_table(term,'[[:space:]]+') word
        where strpos(lower(concat_ws(' ',a.track->>'title',a.track->>'tags',a.track->>'name',l.refs)),word)=0)
    order by l.created_at desc nulls last,a.created_at desc,a.id limit 21 offset skip_rows;
  end if;
end $$;

create function public.discovery_write(actor bigint, handle text, params jsonb)
returns boolean language plpgsql set search_path = public, pg_temp as $$
declare
  op text := params->>'op';
  rid uuid := (params->>'request')::uuid;
  tid uuid := (params->>'track')::uuid;
begin
  if op='create' then
    insert into music_requests(owner_id,username,kind,title,details,refs,budget)
    values(actor,handle,params->>'kind',params->>'title',params->>'details',params->>'refs',params->>'budget');
  elsif op='close' then
    update music_requests set closed=true where id=rid and owner_id=actor and not closed;
  elsif op='withdraw' then
    delete from music_replies where request_id=rid and beat_id=tid and sender=actor;
  elsif op='unlist' then
    delete from music_listings where beat_id=tid and exists(select from beats where id=tid and telegram_user_id=actor);
  else
    if not exists(select from discovery_audio where id=tid and owner_id=actor) then return false; end if;
    if op='list' then
      insert into music_listings(beat_id,kind,refs) values(tid,params->>'kind',params->>'refs')
      on conflict (beat_id) do update set kind=excluded.kind,refs=excluded.refs;
    elsif op='send' then
      perform 1 from music_requests where id=rid and not closed and owner_id<>actor for update;
      if not found then return false; end if;
      insert into music_replies(request_id,beat_id,sender,username) values(rid,tid,actor,handle)
      on conflict do nothing;
    else return false;
    end if;
  end if;
  return found;
end $$;
revoke all on function public.discovery_read(bigint,jsonb), public.discovery_write(bigint,text,jsonb) from public,anon,authenticated;
grant execute on function public.discovery_read(bigint,jsonb), public.discovery_write(bigint,text,jsonb) to service_role;
notify pgrst, 'reload schema';

create table public.creator_follows (
  follower bigint not null,
  creator bigint references public.producer_profiles(telegram_user_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(follower, creator),
  check (creator <> follower)
);
create index creator_follows_by_creator on public.creator_follows(creator);
alter table public.creator_follows enable row level security;
revoke all on public.creator_follows from public, anon, authenticated;
grant select,insert,delete on public.creator_follows to service_role;

create function public.creator_subscription(actor bigint, target text, operation text)
returns jsonb language plpgsql set search_path = '' as $$
declare
  author public.producer_profiles%rowtype;
begin
  if operation='list' then
    return jsonb_build_object('authors',coalesce((
      select jsonb_agg(jsonb_build_object('slug',p.slug,'name',p.display_name) order by f.created_at desc,p.slug)
      from public.creator_follows f join public.producer_profiles p on p.telegram_user_id=f.creator
      where f.follower=actor and p.published
    ),'[]'::jsonb));
  end if;
  select * into author from public.producer_profiles where slug=target;
  if not found then return null; end if;
  if operation='unfollow' then
    delete from public.creator_follows where follower=actor and creator=author.telegram_user_id;
  end if;
  if not author.published then return null; end if;
  if operation='follow' and actor<>author.telegram_user_id then
    insert into public.creator_follows(follower,creator) values(actor,author.telegram_user_id) on conflict do nothing;
  end if;
  return jsonb_build_object('slug',author.slug,'name',author.display_name,'own',author.telegram_user_id=actor,
    'count',(select count(*) from public.creator_follows where creator=author.telegram_user_id),
    'following',exists(select from public.creator_follows where follower=actor and creator=author.telegram_user_id));
end $$;
revoke all on function public.creator_subscription(bigint,text,text) from public,anon,authenticated;
grant execute on function public.creator_subscription(bigint,text,text) to service_role;

create or replace function public.discovery_read(actor bigint, params jsonb)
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
    select a.track || jsonb_build_object('publishedAt',l.created_at,'listed',l.beat_id is not null,
      'kind',coalesce(l.kind,case when a.is_loop_source then 'loop' else 'beat' end),'refs',coalesce(l.refs,''))
    from discovery_audio a left join music_listings l on a.id=l.beat_id
    where ((mode='catalog' and l.beat_id is not null and category in ('',l.kind)
        and (coalesce(params->>'author','')='' or a.track->>'slug'=params->>'author')
        and (params->>'following' is distinct from 'true' or exists (
          select 1 from public.creator_follows f where f.follower=actor and f.creator=a.owner_id)))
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


notify pgrst,'reload schema';

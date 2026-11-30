alter table public.beats
  add column profile_audio_public boolean not null default false,
  add column sold_exclusive boolean not null default false,
  add constraint beats_exclusive_visibility check (not sold_exclusive or not listed_on_profile);

alter table public.producer_deals
  add column request_user_id bigint,
  add column request_license text check (request_license in ('MP3','WAV','Exclusive'));

create unique index producer_deals_open_request_idx
  on public.producer_deals (beat_id, request_user_id, request_license)
  where request_user_id is not null and completed_at is null;

create function public.find_profile_audio(
  p_owner bigint, p_kind text, p_query text, p_tags text, p_key text, p_min integer, p_max integer
)
returns table (id uuid, title text, bpm text, musical_key text, tags text, is_loop_source boolean, playable boolean, created_at timestamptz)
language sql stable set search_path = '' as $catalog$
  select b.id, b.title, b.bpm, b.musical_key, b.tags, b.is_loop_source,
    (b.profile_audio_public and (b.audio_path is not null or b.telegram_source_message_id is not null)), b.created_at
  from public.beats b
  where b.telegram_user_id = p_owner and b.listed_on_profile and not b.sold_exclusive
    and (p_kind = 'all' or b.is_loop_source = (p_kind = 'loops'))
    and (p_query = '' or strpos(lower(b.title), lower(p_query)) > 0)
    and (p_tags = '' or strpos(lower(b.tags), lower(p_tags)) > 0)
    and (p_key = '' or b.musical_key = p_key)
    and ((p_min is null and p_max is null) or
      case when b.bpm ~ '^[0-9]{1,3}$'
        then b.bpm::integer between coalesce(p_min, 1) and coalesce(p_max, 300)
        else false end)
$catalog$;

revoke all on function public.find_profile_audio(bigint,text,text,text,text,integer,integer) from public, anon, authenticated;
grant execute on function public.find_profile_audio(bigint,text,text,text,text,integer,integer) to service_role;

notify pgrst, 'reload schema';

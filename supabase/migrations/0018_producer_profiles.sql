create table public.producer_profiles (
  telegram_user_id bigint primary key,
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9_-]{2,29}$'),
  display_name text not null check (char_length(btrim(display_name)) between 1 and 80),
  bio text not null default '' check (char_length(bio) <= 500),
  contact text not null default '' check (contact = '' or contact ~ '^[a-zA-Z0-9_]{4,32}$'),
  published boolean not null default false
);

alter table public.producer_profiles enable row level security;
revoke all on public.producer_profiles from anon, authenticated;
grant select, insert, update on public.producer_profiles to service_role;

alter table public.beats
  add column listed_on_profile boolean not null default false;
create index beats_profile_listing_idx on public.beats (telegram_user_id, created_at desc, id desc)
  where listed_on_profile and not is_loop_source;

alter table public.loop_producers
  add column profile_slug text check (profile_slug ~ '^[a-z0-9][a-z0-9_-]{2,29}$');

notify pgrst, 'reload schema';

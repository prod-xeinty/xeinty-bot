alter table public.beats add column profile_cover_public boolean not null default false;
notify pgrst, 'reload schema';

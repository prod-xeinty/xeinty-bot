alter table public.beats
  add column if not exists youtube_title text not null default ''
  check (char_length(youtube_title) <= 100);

-- ============================================================================
-- SARGAM — Complete Supabase Database Schema & Row Level Security (RLS)
-- ============================================================================
-- Run this script in: Supabase Dashboard -> SQL Editor -> New Query
-- This script is idempotent (safe to re-run).
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. UTILITY TRIGGER: Auto-update updated_at timestamp
-- ----------------------------------------------------------------------------
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 2. PROFILES
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  display_name text not null default 'Listener',
  avatar_url text,
  role text not null default 'user' check (role in ('user', 'admin')),
  tier text not null default 'free' check (tier in ('free', 'premium')),
  is_suspended boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_email on public.profiles (email);
create index if not exists idx_profiles_role on public.profiles (role);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.handle_updated_at();

-- Helper to check admin role without RLS recursion
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role = 'admin'
      and is_suspended = false
  );
$$;

-- ----------------------------------------------------------------------------
-- 3. TRACKS (Admin-managed custom & featured catalog)
-- ----------------------------------------------------------------------------
create table if not exists public.tracks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  artist text not null default 'Unknown Artist',
  album text,
  genre text,
  cover_url text,
  audio_url text,
  saavn_id text,
  duration_seconds integer not null default 0,
  is_featured boolean not null default false,
  is_hidden boolean not null default false,
  play_count bigint not null default 0,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_tracks_featured on public.tracks (is_featured) where is_hidden = false;
create index if not exists idx_tracks_genre on public.tracks (genre);
create index if not exists idx_tracks_saavn_id on public.tracks (saavn_id);

drop trigger if exists trg_tracks_updated_at on public.tracks;
create trigger trg_tracks_updated_at
  before update on public.tracks
  for each row execute function public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- 4. PLAYLISTS (User & Admin-curated playlists)
-- ----------------------------------------------------------------------------
create table if not exists public.playlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,
  name text not null,
  description text,
  cover_url text,
  is_curated boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_playlists_user on public.playlists (user_id);
create index if not exists idx_playlists_curated on public.playlists (is_curated);

-- Repair legacy foreign key if an older schema pointed playlists.user_id to auth.users or public.users
do $$
begin
  if exists (
    select 1
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname = 'playlists'
      and c.conname = 'playlists_user_id_fkey'
  ) then
    alter table public.playlists drop constraint playlists_user_id_fkey;
  end if;

  alter table public.playlists
    add constraint playlists_user_id_fkey
    foreign key (user_id) references public.profiles(id) on delete cascade;
exception when others then
  raise notice 'Could not update playlists_user_id_fkey: %', sqlerrm;
end $$;

drop trigger if exists trg_playlists_updated_at on public.playlists;
create trigger trg_playlists_updated_at
  before update on public.playlists
  for each row execute function public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- 5. PLAYLIST_TRACKS (Join table supporting custom tracks & external songs)
-- ----------------------------------------------------------------------------
create table if not exists public.playlist_tracks (
  id uuid primary key default gen_random_uuid(),
  playlist_id uuid not null references public.playlists(id) on delete cascade,
  track_id uuid references public.tracks(id) on delete set null,
  song_id text not null,
  song_name text not null,
  song_artist text,
  song_image text,
  song_url text,
  position integer not null default 0,
  added_at timestamptz not null default now()
);

create index if not exists idx_playlist_tracks_playlist on public.playlist_tracks (playlist_id, position);

-- ----------------------------------------------------------------------------
-- 6. LIKED_SONGS
-- ----------------------------------------------------------------------------
create table if not exists public.liked_songs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  track_id uuid references public.tracks(id) on delete set null,
  song_id text not null,
  song_name text not null default '',
  song_artist text,
  song_image text,
  song_url text,
  created_at timestamptz not null default now(),
  unique (user_id, song_id)
);

create index if not exists idx_liked_songs_user on public.liked_songs (user_id, created_at desc);

-- ----------------------------------------------------------------------------
-- 7. LISTENING_HISTORY (Powers Recently Played, Listening Hours & Analytics)
-- ----------------------------------------------------------------------------
create table if not exists public.listening_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  song_id text not null,
  song_name text not null default 'Unknown Track',
  song_artist text,
  song_image text,
  song_url text,
  duration_seconds integer not null default 0 check (duration_seconds >= 0),
  played_at timestamptz not null default now()
);

create index if not exists idx_listening_history_user_time on public.listening_history (user_id, played_at desc);
create index if not exists idx_listening_history_played_at on public.listening_history (played_at desc);
create index if not exists idx_listening_history_song on public.listening_history (song_id);

-- ----------------------------------------------------------------------------
-- 8. FEATURED_SECTIONS (Dynamic Homepage Sections & Banners)
-- ----------------------------------------------------------------------------
create table if not exists public.featured_sections (
  id uuid primary key default gen_random_uuid(),
  section_key text not null,
  title text not null,
  subtitle text,
  banner_url text,
  query_or_playlist_id text,
  item_type text not null default 'playlist' check (item_type in ('banner', 'playlist', 'section')),
  position integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_featured_sections_active on public.featured_sections (is_active, position);

drop trigger if exists trg_featured_sections_updated_at on public.featured_sections;
create trigger trg_featured_sections_updated_at
  before update on public.featured_sections
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.tracks enable row level security;
alter table public.playlists enable row level security;
alter table public.playlist_tracks enable row level security;
alter table public.liked_songs enable row level security;
alter table public.listening_history enable row level security;
alter table public.featured_sections enable row level security;

-- PROFILES
drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id or public.is_admin());

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id and role = (select p.role from public.profiles p where p.id = auth.uid()));

drop policy if exists "Admins full access on profiles" on public.profiles;
create policy "Admins full access on profiles"
  on public.profiles for all
  using (public.is_admin())
  with check (public.is_admin());

-- TRACKS
drop policy if exists "Public can view visible tracks" on public.tracks;
create policy "Public can view visible tracks"
  on public.tracks for select
  using (is_hidden = false or public.is_admin());

drop policy if exists "Admins full access on tracks" on public.tracks;
create policy "Admins full access on tracks"
  on public.tracks for all
  using (public.is_admin())
  with check (public.is_admin());

-- PLAYLISTS
drop policy if exists "Users view own or curated playlists" on public.playlists;
create policy "Users view own or curated playlists"
  on public.playlists for select
  using (user_id = auth.uid() or is_curated = true or public.is_admin());

drop policy if exists "Users insert own playlists" on public.playlists;
create policy "Users insert own playlists"
  on public.playlists for insert
  with check (user_id = auth.uid() or public.is_admin());

drop policy if exists "Users update own playlists" on public.playlists;
create policy "Users update own playlists"
  on public.playlists for update
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

drop policy if exists "Users delete own playlists" on public.playlists;
create policy "Users delete own playlists"
  on public.playlists for delete
  using (user_id = auth.uid() or public.is_admin());

-- PLAYLIST_TRACKS
drop policy if exists "View tracks of accessible playlists" on public.playlist_tracks;
create policy "View tracks of accessible playlists"
  on public.playlist_tracks for select
  using (
    exists (
      select 1 from public.playlists p
      where p.id = playlist_id
        and (p.user_id = auth.uid() or p.is_curated = true or public.is_admin())
    )
  );

drop policy if exists "Manage tracks in own playlists" on public.playlist_tracks;
create policy "Manage tracks in own playlists"
  on public.playlist_tracks for all
  using (
    exists (
      select 1 from public.playlists p
      where p.id = playlist_id
        and (p.user_id = auth.uid() or public.is_admin())
    )
  )
  with check (
    exists (
      select 1 from public.playlists p
      where p.id = playlist_id
        and (p.user_id = auth.uid() or public.is_admin())
    )
  );

-- LIKED_SONGS
drop policy if exists "Users view own liked songs" on public.liked_songs;
create policy "Users view own liked songs"
  on public.liked_songs for select
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "Users manage own liked songs" on public.liked_songs;
create policy "Users manage own liked songs"
  on public.liked_songs for all
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

-- LISTENING_HISTORY
drop policy if exists "Users view own listening history" on public.listening_history;
create policy "Users view own listening history"
  on public.listening_history for select
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "Users insert own listening history" on public.listening_history;
create policy "Users insert own listening history"
  on public.listening_history for insert
  with check (user_id = auth.uid());

drop policy if exists "Users update own listening history" on public.listening_history;
create policy "Users update own listening history"
  on public.listening_history for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "Users delete own listening history" on public.listening_history;
create policy "Users delete own listening history"
  on public.listening_history for delete
  using (user_id = auth.uid() or public.is_admin());

-- FEATURED_SECTIONS
drop policy if exists "Public can view active featured sections" on public.featured_sections;
create policy "Public can view active featured sections"
  on public.featured_sections for select
  using (is_active = true or public.is_admin());

drop policy if exists "Admins full access on featured sections" on public.featured_sections;
create policy "Admins full access on featured sections"
  on public.featured_sections for all
  using (public.is_admin())
  with check (public.is_admin());

-- ============================================================================
-- SEED: Default homepage curated sections (only inserted if table is empty)
-- ============================================================================
insert into public.featured_sections (section_key, title, subtitle, banner_url, query_or_playlist_id, item_type, position, is_active)
select * from (
  values
    ('global_hits', 'Top 50 Global', 'Trending worldwide right now', 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?q=80&w=600&fit=crop', 'Global Hits', 'playlist', 0, true),
    ('lofi_chill', 'Chill Vibes', 'Warm lo-fi & acoustic sessions', 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?q=80&w=600&fit=crop', 'Lofi Chill', 'playlist', 1, true),
    ('bollywood_new', 'New in Bollywood', 'Fresh releases and film scores', 'https://images.unsplash.com/photo-1498038432885-c6f3f1b912ee?q=80&w=600&fit=crop', 'Latest Bollywood', 'playlist', 2, true)
) as v(section_key, title, subtitle, banner_url, query_or_playlist_id, item_type, position, is_active)
where not exists (select 1 from public.featured_sections limit 1);

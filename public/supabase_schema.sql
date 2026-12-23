-- =========================================================
-- MASTI MUSIC — SUPABASE DATABASE SCHEMA & RLS POLICIES
-- Paste this entire file into the Supabase SQL Editor and run.
-- =========================================================

-- Enable UUID extension
create extension if not exists pgcrypto;

-- 1. USERS TABLE
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text unique not null,
  avatar_url text,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz default now()
);

-- 2. FAVORITES TABLE
create table if not exists public.favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  song_id text not null,
  song_name text,
  song_image text,
  created_at timestamptz default now(),
  unique(user_id, song_id)
);

-- 3. PLAYLISTS TABLE
create table if not exists public.playlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  name text not null,
  created_at timestamptz default now()
);

-- 4. PLAYLIST_SONGS TABLE
create table if not exists public.playlist_songs (
  id uuid primary key default gen_random_uuid(),
  playlist_id uuid not null references public.playlists(id) on delete cascade,
  song_id text not null,
  song_name text,
  song_image text,
  added_at timestamptz default now(),
  unique(playlist_id, song_id)
);

-- 5. RECENTLY_PLAYED TABLE
create table if not exists public.recently_played (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  song_id text not null,
  song_name text,
  song_image text,
  played_at timestamptz default now()
);

-- 6. FEATURED_CONTENT TABLE (Admin Overrides)
create table if not exists public.featured_content (
  id uuid primary key default gen_random_uuid(),
  song_id text not null,
  song_name text,
  song_image text,
  section text not null, -- e.g. "trending_hits", "top_charts"
  position integer default 0,
  added_by uuid references public.users(id),
  created_at timestamptz default now()
);

-- =========================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- =========================================================

alter table public.users enable row level security;
alter table public.favorites enable row level security;
alter table public.playlists enable row level security;
alter table public.playlist_songs enable row level security;
alter table public.recently_played enable row level security;
alter table public.featured_content enable row level security;

-- Admin check helper function (prevents recursive policy issues)
create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.users
    where id = auth.uid()
      and role = 'admin'
  );
$$;

-- Drop existing policies if re-running script
drop policy if exists "Users can view own profile or admins view all" on public.users;
drop policy if exists "Users can update own profile" on public.users;
drop policy if exists "Admins can manage users" on public.users;
drop policy if exists "Users can manage own favorites" on public.favorites;
drop policy if exists "Users can manage own playlists" on public.playlists;
drop policy if exists "Users can manage own playlist songs" on public.playlist_songs;
drop policy if exists "Users can manage own recently played" on public.recently_played;
drop policy if exists "Everyone can view featured content" on public.featured_content;
drop policy if exists "Only admins can modify featured content" on public.featured_content;

-- Users policies
create policy "Users can view own profile or admins view all"
on public.users for select
using (auth.uid() = id or public.is_admin());

create policy "Users can update own profile"
on public.users for update
using (auth.uid() = id)
with check (auth.uid() = id);

create policy "Admins can manage users"
on public.users for all
using (public.is_admin())
with check (public.is_admin());

-- Favorites policies
create policy "Users can manage own favorites"
on public.favorites for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

-- Playlist policies
create policy "Users can manage own playlists"
on public.playlists for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

-- Playlist songs policies
create policy "Users can manage own playlist songs"
on public.playlist_songs for all
using (
  exists (
    select 1 from public.playlists
    where playlists.id = playlist_songs.playlist_id
      and playlists.user_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.playlists
    where playlists.id = playlist_songs.playlist_id
      and playlists.user_id = auth.uid()
  )
);

-- Recently played policies
create policy "Users can manage own recently played"
on public.recently_played for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

-- Featured content policies (Public read, admin write)
create policy "Everyone can view featured content"
on public.featured_content for select
using (true);

create policy "Only admins can modify featured content"
on public.featured_content for all
using (public.is_admin())
with check (public.is_admin());

-- =========================================================
-- PERFORMANCE INDEXES
-- =========================================================
create index if not exists idx_favorites_user_id on public.favorites(user_id);
create index if not exists idx_playlists_user_id on public.playlists(user_id);
create index if not exists idx_playlist_songs_playlist_id on public.playlist_songs(playlist_id);
create index if not exists idx_recently_played_user_id on public.recently_played(user_id);
create index if not exists idx_recently_played_played_at on public.recently_played(played_at desc);
create index if not exists idx_featured_content_section_position on public.featured_content(section, position);

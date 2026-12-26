import { randomUUID } from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

const ADMIN_EMAIL = 'aggarwalharshit345@gmail.com';
const FIREBASE_API_KEY = process.env.NEXT_PUBLIC_FIREBASE_API_KEY || '';

interface FirebaseIdentity {
  email: string;
  name: string;
  avatarUrl: string | null;
}

interface ProfileRecord {
  id: string;
  email: string;
  display_name: string;
  avatar_url: string | null;
  role: 'user' | 'admin';
  tier: 'free' | 'premium';
  is_suspended: boolean;
  created_at: string;
  updated_at?: string;
}

function jsonError(error: string, status: number) {
  return NextResponse.json({ success: false, error }, { status });
}

function isMissingTableError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = 'code' in err ? String((err as { code?: unknown }).code || '') : '';
  const msg = 'message' in err ? String((err as { message?: unknown }).message || '') : '';
  return (
    code === 'PGRST205' ||
    code === '42P01' ||
    /relation .* does not exist|could not find the table/i.test(msg)
  );
}

function isForeignKeyError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = 'code' in err ? String((err as { code?: unknown }).code || '') : '';
  const msg = 'message' in err ? String((err as { message?: unknown }).message || '') : '';
  return code === '23503' || /foreign key constraint|playlists_user_id_fkey/i.test(msg);
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function formatDbError(err: unknown, fallback: string): string {
  const msg = err instanceof Error ? err.message : typeof err === 'object' && err && 'message' in err ? String((err as { message: unknown }).message) : fallback;
  if (isMissingTableError(err)) {
    return `${msg} — Please run supabase/schema.sql in your Supabase SQL Editor to create the required Sargam tables.`;
  }
  if (isForeignKeyError(err)) {
    return 'Playlist foreign key mismatch (playlists_user_id_fkey). Please re-run supabase/schema.sql in Supabase SQL Editor so playlists.user_id references public.profiles(id).';
  }
  return msg || fallback;
}

async function getFirebaseIdentity(request: Request): Promise<FirebaseIdentity | null> {
  const token = request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return null;

  try {
    const apiKey = FIREBASE_API_KEY || process.env.NEXT_PUBLIC_FIREBASE_API_KEY || '';
    if (!apiKey) return null;

    const response = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: token }),
        cache: 'no-store',
      }
    );
    if (!response.ok) return null;

    const payload = await response.json();
    const user = payload.users?.[0];
    if (!user?.localId || !user.email) return null;

    return {
      email: String(user.email).toLowerCase().trim(),
      name: user.displayName || user.email.split('@')[0],
      avatarUrl: user.photoUrl || null,
    };
  } catch {
    return null;
  }
}

function getAdminDatabase(): SupabaseClient | null {
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (
    !rawUrl ||
    !serviceRoleKey ||
    rawUrl.includes('your-supabase-project') ||
    serviceRoleKey.includes('your-service-role') ||
    serviceRoleKey.length < 20
  ) {
    return null;
  }

  const url = rawUrl.startsWith('http://') || rawUrl.startsWith('https://')
    ? rawUrl
    : `https://${rawUrl}.supabase.co`;

  try {
    return createClient(url, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  } catch (err) {
    console.error('[admin API] Failed to initialize Supabase client:', err);
    return null;
  }
}

function adminDatabaseConfigError() {
  console.error('[admin API] Supabase server environment variables are missing or invalid.');
  return 'Database service is temporarily unavailable.';
}

async function ensureProfile(
  database: SupabaseClient,
  identity: FirebaseIdentity,
  overrides?: { display_name?: string; avatar_url?: string | null }
): Promise<ProfileRecord> {
  const { data: existing, error: lookupError } = await database
    .from('profiles')
    .select('id, email, display_name, avatar_url, role, tier, is_suspended, created_at, updated_at')
    .eq('email', identity.email)
    .maybeSingle();

  if (lookupError) throw lookupError;

  const isSuper = identity.email === ADMIN_EMAIL;

  if (existing) {
    // Only update if overrides were explicitly provided or super admin role needs enforcing
    const patch: Record<string, unknown> = {};
    if (typeof overrides?.display_name === 'string' && overrides.display_name.trim()) {
      patch.display_name = overrides.display_name.trim().slice(0, 120);
    }
    if (overrides && 'avatar_url' in overrides) {
      patch.avatar_url = overrides.avatar_url ? String(overrides.avatar_url).slice(0, 2048) : null;
    }
    if (isSuper && existing.role !== 'admin') {
      patch.role = 'admin';
    }
    if (Object.keys(patch).length === 0) {
      return existing as ProfileRecord;
    }
    const { data, error } = await database
      .from('profiles')
      .update(patch)
      .eq('id', existing.id)
      .select('id, email, display_name, avatar_url, role, tier, is_suspended, created_at, updated_at')
      .single();
    if (error) throw error;
    return data as ProfileRecord;
  }

  const { data, error } = await database
    .from('profiles')
    .upsert(
      {
        id: randomUUID(),
        email: identity.email,
        display_name: (overrides?.display_name?.trim() || identity.name || 'Listener').slice(0, 120),
        avatar_url: (overrides?.avatar_url ?? identity.avatarUrl) || null,
        role: isSuper ? 'admin' : 'user',
        tier: 'free',
        is_suspended: false,
      },
      { onConflict: 'email', ignoreDuplicates: true }
    )
    .select('id, email, display_name, avatar_url, role, tier, is_suspended, created_at, updated_at')
    .maybeSingle();

  if (error) throw error;
  if (data) return data as ProfileRecord;

  // Concurrent upsert created the row first — fetch it cleanly
  const { data: refetched, error: refetchError } = await database
    .from('profiles')
    .select('id, email, display_name, avatar_url, role, tier, is_suspended, created_at, updated_at')
    .eq('email', identity.email)
    .single();
  if (refetchError || !refetched) {
    throw refetchError || new Error('Could not create or load your user profile.');
  }
  return refetched as ProfileRecord;
}

/** Validates that a UUID exists in public.profiles before writing playlists.user_id */
async function verifyProfileId(database: SupabaseClient, profileId: unknown): Promise<string | null> {
  const id = typeof profileId === 'string' ? profileId.trim() : '';
  if (!id || !UUID_REGEX.test(id)) return null;

  const { data, error } = await database
    .from('profiles')
    .select('id')
    .eq('id', id)
    .maybeSingle();
  if (error || !data?.id) return null;
  return String(data.id);
}

/**
 * Ensures the caller's profile exists in public.profiles and inserts a playlist
 * using ONLY the server-verified user_id (never trusts client-supplied user_id).
 * Automatically recovers if a stale FK points to a legacy public.users table.
 */
async function insertPlaylistSafely(
  database: SupabaseClient,
  identity: FirebaseIdentity,
  verifiedProfile: ProfileRecord,
  payload: {
    name: string;
    description: string | null;
    cover_url: string | null;
    is_curated: boolean;
  }
) {
  let targetUserId = await verifyProfileId(database, verifiedProfile?.id);
  if (!targetUserId) {
    const refreshed = await ensureProfile(database, identity);
    targetUserId = await verifyProfileId(database, refreshed.id);
  }
  if (!targetUserId) {
    return {
      data: null,
      error: new Error('User profile is missing in public.profiles. Please sign out and sign in again.'),
    };
  }

  const firstAttempt = await database
    .from('playlists')
    .insert({
      user_id: targetUserId,
      name: payload.name,
      description: payload.description,
      cover_url: payload.cover_url,
      is_curated: payload.is_curated,
    })
    .select('*')
    .single();

  if (!firstAttempt.error) return firstAttempt;

  if (isForeignKeyError(firstAttempt.error)) {
    // Legacy compatibility: if playlists_user_id_fkey still references public.users(id),
    // upsert the verified caller there and retry once with that server-verified ID.
    try {
      const { data: legacyUser } = await database
        .from('users')
        .upsert(
          {
            id: targetUserId,
            email: identity.email,
            name: verifiedProfile.display_name || identity.name || 'Listener',
            avatar_url: verifiedProfile.avatar_url || identity.avatarUrl || null,
            role: verifiedProfile.role === 'admin' ? 'admin' : 'user',
          },
          { onConflict: 'email' }
        )
        .select('id')
        .maybeSingle();

      if (legacyUser?.id) {
        const retry = await database
          .from('playlists')
          .insert({
            user_id: String(legacyUser.id),
            name: payload.name,
            description: payload.description,
            cover_url: payload.cover_url,
            is_curated: payload.is_curated,
          })
          .select('*')
          .single();
        if (!retry.error) return retry;
      }
    } catch {
      // Legacy public.users table doesn't exist — fall through to original FK error
    }
  }

  return firstAttempt;
}

async function verifyAdminAccess(database: SupabaseClient, identity: FirebaseIdentity): Promise<{ ok: true; profile: ProfileRecord } | { ok: false; response: NextResponse }> {
  const profile = await ensureProfile(database, identity);
  if (profile.is_suspended && identity.email !== ADMIN_EMAIL) {
    return { ok: false, response: jsonError('Your account has been suspended.', 403) };
  }
  const hasAdminRole = profile.role === 'admin' || identity.email === ADMIN_EMAIL;
  if (!hasAdminRole) {
    return { ok: false, response: jsonError('Admin access is required (profiles.role === "admin").', 403) };
  }
  return { ok: true, profile };
}

export async function GET(request: Request) {
  const database = getAdminDatabase();
  if (!database) {
    return jsonError(adminDatabaseConfigError(), 503);
  }

  const url = new URL(request.url);
  const resource = url.searchParams.get('resource') || 'status';

  // --------------------------------------------------------------------------
  // PUBLIC READ-ONLY RESOURCES (Homepage dynamic content)
  // Gracefully return empty arrays if schema.sql hasn't been executed yet.
  // --------------------------------------------------------------------------
  if (resource === 'public_tracks') {
    try {
      const featuredOnly = url.searchParams.get('featured') === 'true';
      let query = database
        .from('tracks')
        .select('*')
        .eq('is_hidden', false)
        .order('created_at', { ascending: false });
      if (featuredOnly) query = query.eq('is_featured', true);
      const { data, error } = await query;
      if (error) {
        if (isMissingTableError(error)) {
          console.warn('[admin API] tracks table missing; returning empty array.');
          return NextResponse.json({ success: true, data: [] });
        }
        throw error;
      }
      return NextResponse.json({ success: true, data: data || [] });
    } catch (error) {
      console.error('[admin API] public_tracks failed:', error);
      return jsonError('Could not load public tracks.', 500);
    }
  }

  if (resource === 'public_featured_sections') {
    try {
      const { data, error } = await database
        .from('featured_sections')
        .select('*')
        .eq('is_active', true)
        .order('position', { ascending: true });
      if (error) {
        if (isMissingTableError(error)) {
          console.warn('[admin API] featured_sections table missing; returning empty array.');
          return NextResponse.json({ success: true, data: [] });
        }
        throw error;
      }
      return NextResponse.json({ success: true, data: data || [] });
    } catch (error) {
      console.error('[admin API] public_featured_sections failed:', error);
      return jsonError('Could not load featured sections.', 500);
    }
  }

  if (resource === 'public_curated_playlists') {
    try {
      const { data, error } = await database
        .from('playlists')
        .select('*, playlist_tracks(*)')
        .eq('is_curated', true)
        .order('created_at', { ascending: false });
      if (error) {
        if (isMissingTableError(error)) {
          console.warn('[admin API] playlists table missing; returning empty array.');
          return NextResponse.json({ success: true, data: [] });
        }
        throw error;
      }
      return NextResponse.json({ success: true, data: data || [] });
    } catch (error) {
      console.error('[admin API] public_curated_playlists failed:', error);
      return jsonError('Could not load curated playlists.', 500);
    }
  }

  // --------------------------------------------------------------------------
  // AUTHENTICATED USER RESOURCES
  // --------------------------------------------------------------------------
  const identity = await getFirebaseIdentity(request);
  if (!identity) return jsonError('Your sign-in session is invalid or expired. Please sign in again.', 401);

  try {
    if (resource === 'profile') {
      const profile = await ensureProfile(database, identity);
      const [liked, pls, history] = await Promise.all([
        database.from('liked_songs').select('id', { count: 'exact', head: true }).eq('user_id', profile.id),
        database.from('playlists').select('id', { count: 'exact', head: true }).eq('user_id', profile.id),
        database.from('listening_history').select('duration_seconds').eq('user_id', profile.id),
      ]);
      const err = liked.error || pls.error || history.error;
      if (err) throw err;

      const rows = history.data || [];
      const totalListeningSeconds = rows.reduce((sum, r) => sum + (Number(r.duration_seconds) || 0), 0);

      return NextResponse.json({
        success: true,
        data: {
          profile,
          stats: {
            likedCount: liked.count ?? 0,
            playlistsCount: pls.count ?? 0,
            totalPlays: rows.length,
            totalListeningSeconds,
          },
        },
      });
    }

    if (resource === 'favorites') {
      const profile = await ensureProfile(database, identity);
      const { data, error } = await database
        .from('liked_songs')
        .select('id, song_id, song_name, song_artist, song_image, song_url, created_at')
        .eq('user_id', profile.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return NextResponse.json({
        success: true,
        data: (data || []).map((row) => ({
          id: row.song_id,
          name: row.song_name,
          artist: row.song_artist || 'Unknown Artist',
          image: row.song_image || '',
          url: row.song_url || '',
          created_at: row.created_at,
        })),
      });
    }

    if (resource === 'playlists') {
      const profile = await ensureProfile(database, identity);
      const isAdminUser = profile.role === 'admin' || identity.email === ADMIN_EMAIL;

      const userPlaylistsRes = await database
        .from('playlists')
        .select('*, playlist_tracks(*)')
        .eq('user_id', profile.id)
        .order('created_at', { ascending: false });
      if (userPlaylistsRes.error) throw userPlaylistsRes.error;

      let combined = userPlaylistsRes.data || [];

      if (isAdminUser) {
        const curatedRes = await database
          .from('playlists')
          .select('*, playlist_tracks(*)')
          .eq('is_curated', true)
          .order('created_at', { ascending: false });
        if (curatedRes.error) throw curatedRes.error;

        const byId = new Map<string, typeof combined[number]>();
        for (const pl of [...combined, ...(curatedRes.data || [])]) {
          if (!byId.has(pl.id)) byId.set(pl.id, pl);
        }
        combined = Array.from(byId.values());
      }

      return NextResponse.json({
        success: true,
        data: combined.map((pl) => ({
          id: pl.id,
          user_id: pl.user_id,
          name: pl.name,
          description: pl.description,
          cover_url: pl.cover_url,
          is_curated: Boolean(pl.is_curated),
          created_at: pl.created_at,
          songs: (pl.playlist_tracks || [])
            .sort((a: { position?: number }, b: { position?: number }) => (a.position ?? 0) - (b.position ?? 0))
            .map((pt: { song_id: string; song_name: string; song_artist?: string; song_image?: string; song_url?: string }) => ({
              id: pt.song_id,
              name: pt.song_name,
              artist: pt.song_artist || '',
              image: pt.song_image || '',
              url: pt.song_url || '',
            })),
        })),
      });
    }

    if (resource === 'listening_history' || resource === 'recently_played') {
      const profile = await ensureProfile(database, identity);
      const { data, error } = await database
        .from('listening_history')
        .select('id, song_id, song_name, song_artist, song_image, song_url, duration_seconds, played_at')
        .eq('user_id', profile.id)
        .order('played_at', { ascending: false })
        .limit(50);
      if (error) throw error;

      const items = (data || []).map((row) => ({
        historyId: row.id,
        id: row.song_id,
        name: row.song_name,
        artist: row.song_artist || 'Unknown Artist',
        image: row.song_image || '',
        url: row.song_url || '',
        duration_seconds: row.duration_seconds || 0,
        played_at: row.played_at,
      }));

      return NextResponse.json({ success: true, data: items });
    }

    // --------------------------------------------------------------------------
    // STRICT ADMIN-ONLY RESOURCES
    // --------------------------------------------------------------------------
    let adminCheck;
    try {
      adminCheck = await verifyAdminAccess(database, identity);
    } catch (adminErr) {
      console.error('[admin API] Admin verification failed:', adminErr);
      return jsonError(formatDbError(adminErr, 'Could not verify admin privileges.'), 500);
    }
    if (!adminCheck.ok) return adminCheck.response;

    if (resource === 'status') {
      const { count, error } = await database.from('profiles').select('id', { head: true, count: 'exact' });
      if (error) throw error;
      return NextResponse.json({
        success: true,
        data: { ready: true, liveDatabase: true, registeredUsersCount: count ?? 0 },
      });
    }

    if (resource === 'stats') {
      const now = Date.now();
      const today = new Date(now - 24 * 60 * 60 * 1000).toISOString();
      const week = new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString();
      const [users, tracks, featuredTracks, playlists, liked, playsToday, playsWeek, allDuration] = await Promise.all([
        database.from('profiles').select('id', { count: 'exact', head: true }),
        database.from('tracks').select('id', { count: 'exact', head: true }),
        database.from('tracks').select('id', { count: 'exact', head: true }).eq('is_featured', true).eq('is_hidden', false),
        database.from('playlists').select('id', { count: 'exact', head: true }),
        database.from('liked_songs').select('id', { count: 'exact', head: true }),
        database.from('listening_history').select('id', { count: 'exact', head: true }).gte('played_at', today),
        database.from('listening_history').select('id', { count: 'exact', head: true }).gte('played_at', week),
        database.from('listening_history').select('duration_seconds').limit(5000),
      ]);
      const queryError = users.error || tracks.error || featuredTracks.error || playlists.error || liked.error || playsToday.error || playsWeek.error || allDuration.error;
      if (queryError) throw queryError;

      const totalSeconds = (allDuration.data || []).reduce((acc, r) => acc + (Number(r.duration_seconds) || 0), 0);

      return NextResponse.json({
        success: true,
        data: {
          usersCount: users.count ?? 0,
          tracksCount: tracks.count ?? 0,
          featuredCount: featuredTracks.count ?? 0,
          playlistsCount: playlists.count ?? 0,
          favoritesCount: liked.count ?? 0,
          playsToday: playsToday.count ?? 0,
          playsThisWeek: playsWeek.count ?? 0,
          totalListeningHours: Number((totalSeconds / 3600).toFixed(2)),
        },
      });
    }

    if (resource === 'users') {
      const [profilesRes, historyRes, playlistsRes] = await Promise.all([
        database.from('profiles').select('id, email, display_name, avatar_url, role, tier, is_suspended, created_at').order('created_at', { ascending: false }),
        database.from('listening_history').select('user_id, duration_seconds').limit(10000),
        database.from('playlists').select('user_id').limit(5000),
      ]);
      const err = profilesRes.error || historyRes.error || playlistsRes.error;
      if (err) throw err;

      const secondsByUser = new Map<string, number>();
      for (const h of historyRes.data || []) {
        if (!h.user_id) continue;
        secondsByUser.set(h.user_id, (secondsByUser.get(h.user_id) || 0) + (Number(h.duration_seconds) || 0));
      }

      const playlistsByUser = new Map<string, number>();
      for (const p of playlistsRes.data || []) {
        if (!p.user_id) continue;
        playlistsByUser.set(p.user_id, (playlistsByUser.get(p.user_id) || 0) + 1);
      }

      const enriched = (profilesRes.data || []).map((u) => ({
        id: u.id,
        email: u.email,
        name: u.display_name,
        display_name: u.display_name,
        avatar_url: u.avatar_url,
        role: u.role,
        tier: u.tier || 'free',
        is_suspended: Boolean(u.is_suspended),
        created_at: u.created_at,
        listening_seconds: secondsByUser.get(u.id) || 0,
        listening_hours: Number(((secondsByUser.get(u.id) || 0) / 3600).toFixed(2)),
        playlists_count: playlistsByUser.get(u.id) || 0,
      }));

      return NextResponse.json({ success: true, data: enriched });
    }

    if (resource === 'tracks') {
      const { data, error } = await database
        .from('tracks')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return NextResponse.json({ success: true, data: data || [] });
    }

    if (resource === 'featured_sections' || resource === 'featured') {
      const [sectionsRes, curatedRes] = await Promise.all([
        database.from('featured_sections').select('*').order('position', { ascending: true }),
        database.from('playlists').select('*, playlist_tracks(*)').eq('is_curated', true).order('created_at', { ascending: false }),
      ]);
      const err = sectionsRes.error || curatedRes.error;
      if (err) throw err;
      return NextResponse.json({
        success: true,
        data: {
          sections: sectionsRes.data || [],
          curatedPlaylists: curatedRes.data || [],
        },
      });
    }

    if (resource === 'analytics') {
      const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
      const [usersCountRes, allHistoryRes] = await Promise.all([
        database.from('profiles').select('id', { count: 'exact', head: true }),
        database
          .from('listening_history')
          .select('song_id, song_name, song_artist, song_image, duration_seconds, played_at, user_id', { count: 'exact' })
          .order('played_at', { ascending: false })
          .limit(5000),
      ]);
      const err = usersCountRes.error || allHistoryRes.error;
      if (err) throw err;

      const plays = allHistoryRes.data || [];
      const recentPlays = plays.filter((p) => p.played_at >= weekAgo);
      const totalSeconds = plays.reduce((acc, p) => acc + (Number(p.duration_seconds) || 0), 0);
      const popularSongs = new Map<string, { id: string; name: string; artist: string; image: string | null; plays: number; totalSeconds: number }>();

      for (const play of plays) {
        const songId = String(play.song_id || 'unknown');
        const current = popularSongs.get(songId) || {
          id: songId,
          name: play.song_name || 'Unknown Track',
          artist: play.song_artist || 'Unknown Artist',
          image: play.song_image || null,
          plays: 0,
          totalSeconds: 0,
        };
        current.plays += 1;
        current.totalSeconds += Number(play.duration_seconds) || 0;
        popularSongs.set(songId, current);
      }

      return NextResponse.json({
        success: true,
        data: {
          totalUsers: usersCountRes.count ?? 0,
          totalPlays: allHistoryRes.count ?? plays.length,
          playsThisWeek: recentPlays.length,
          activeListeners: new Set(plays.map((p) => p.user_id).filter(Boolean)).size,
          listenersThisWeek: new Set(recentPlays.map((p) => p.user_id).filter(Boolean)).size,
          totalListeningHours: Number((totalSeconds / 3600).toFixed(2)),
          popularSongs: [...popularSongs.values()]
            .sort((a, b) => b.plays - a.plays)
            .slice(0, 15),
        },
      });
    }

    return jsonError('Unknown admin data request.', 404);
  } catch (error) {
    console.error('[admin API] Read failed:', error);
    return jsonError(formatDbError(error, 'Could not load data.'), 500);
  }
}

export async function POST(request: Request) {
  const identity = await getFirebaseIdentity(request);
  if (!identity) return jsonError('Your sign-in session is invalid or expired. Please sign in again.', 401);

  const database = getAdminDatabase();
  if (!database) {
    return jsonError(adminDatabaseConfigError(), 503);
  }

  try {
    const body = await request.json();
    const action = body?.action;

    // --------------------------------------------------------------------------
    // AUTHENTICATED USER ACTIONS
    // --------------------------------------------------------------------------
    if (action === 'sync-user') {
      const profile = await ensureProfile(database, identity, {
        display_name: typeof body.name === 'string' ? body.name : undefined,
        avatar_url: typeof body.avatarUrl === 'string' ? body.avatarUrl : undefined,
      });
      return NextResponse.json({ success: true, data: profile });
    }

    if (action === 'update-profile') {
      const profile = await ensureProfile(database, identity);
      if (profile.is_suspended && identity.email !== ADMIN_EMAIL) {
        return jsonError('Your account is suspended.', 403);
      }
      const patch: Record<string, unknown> = {};
      if (typeof body.display_name === 'string' && body.display_name.trim()) {
        patch.display_name = body.display_name.trim().slice(0, 120);
      }
      if ('avatar_url' in body) {
        patch.avatar_url = typeof body.avatar_url === 'string' && body.avatar_url.trim()
          ? body.avatar_url.trim().slice(0, 2048)
          : null;
      }
      if (body.tier === 'free' || body.tier === 'premium') {
        patch.tier = body.tier;
      }
      if (Object.keys(patch).length === 0) {
        return NextResponse.json({ success: true, data: profile });
      }
      const { data, error } = await database
        .from('profiles')
        .update(patch)
        .eq('id', profile.id)
        .select('id, email, display_name, avatar_url, role, tier, is_suspended, created_at, updated_at')
        .single();
      if (error) throw error;
      return NextResponse.json({ success: true, data });
    }

    if (action === 'log-play') {
      const profile = await ensureProfile(database, identity);
      if (profile.is_suspended && identity.email !== ADMIN_EMAIL) {
        return jsonError('Your account is suspended.', 403);
      }
      const song = body.song;
      if (!song || (!song.id && !song.name)) return jsonError('A song ID or title is required.', 400);

      const durationSeconds = Math.max(0, Math.min(86400, Math.round(Number(body.duration_seconds) || 0)));
      const songId = String(song.id || song.url || song.name).slice(0, 256);

      const { data, error } = await database
        .from('listening_history')
        .insert({
          user_id: profile.id,
          song_id: songId,
          song_name: String(song.name || 'Unknown Track').slice(0, 256),
          song_artist: typeof song.artist === 'string' ? song.artist.slice(0, 256) : null,
          song_image: typeof song.image === 'string' ? song.image.slice(0, 2048) : null,
          song_url: typeof song.url === 'string' ? song.url.slice(0, 2048) : null,
          duration_seconds: durationSeconds,
        })
        .select('id')
        .single();

      if (error) throw error;

      // Best-effort increment play_count if this matches a custom track UUID
      if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(songId)) {
        const { data: trackRow } = await database.from('tracks').select('play_count').eq('id', songId).maybeSingle();
        if (trackRow) {
          await database.from('tracks').update({ play_count: (Number(trackRow.play_count) || 0) + 1 }).eq('id', songId);
        }
      }

      return NextResponse.json({ success: true, data: { historyId: data.id } });
    }

    if (action === 'update-play-duration') {
      const profile = await ensureProfile(database, identity);
      const historyId = String(body.historyId || '');
      const durationSeconds = Math.max(0, Math.min(86400, Math.round(Number(body.duration_seconds) || 0)));
      if (!historyId) return jsonError('historyId is required.', 400);

      const { error } = await database
        .from('listening_history')
        .update({ duration_seconds: durationSeconds })
        .eq('id', historyId)
        .eq('user_id', profile.id);
      if (error) throw error;
      return NextResponse.json({ success: true });
    }

    if (action === 'set-favorite') {
      const profile = await ensureProfile(database, identity);
      const songId = String(body.songId || body.song?.id || '').slice(0, 256);
      if (!songId) return jsonError('A song ID is required.', 400);

      if (body.favorite === true) {
        const { error } = await database.from('liked_songs').upsert({
          user_id: profile.id,
          song_id: songId,
          song_name: String(body.song?.name || '').slice(0, 256),
          song_artist: typeof body.song?.artist === 'string' ? body.song.artist.slice(0, 256) : null,
          song_image: typeof body.song?.image === 'string' ? body.song.image.slice(0, 2048) : null,
          song_url: typeof body.song?.url === 'string' ? body.song.url.slice(0, 2048) : null,
        }, { onConflict: 'user_id,song_id' });
        if (error) throw error;
      } else {
        const { error } = await database
          .from('liked_songs')
          .delete()
          .eq('user_id', profile.id)
          .eq('song_id', songId);
        if (error) throw error;
      }
      return NextResponse.json({ success: true });
    }

    if (action === 'sync-favorites') {
      const profile = await ensureProfile(database, identity);
      const songs = Array.isArray(body.songs) ? body.songs.slice(0, 100) : [];
      const rows = songs
        .filter((s: { id?: string; url?: string }) => s && (s.id || s.url))
        .map((s: { id?: string; url?: string; name?: string; artist?: string; image?: string }) => ({
          user_id: profile.id,
          song_id: String(s.id || s.url).slice(0, 256),
          song_name: String(s.name || '').slice(0, 256),
          song_artist: typeof s.artist === 'string' ? s.artist.slice(0, 256) : null,
          song_image: typeof s.image === 'string' ? s.image.slice(0, 2048) : null,
          song_url: typeof s.url === 'string' ? s.url.slice(0, 2048) : null,
        }));
      if (rows.length > 0) {
        const { error } = await database.from('liked_songs').upsert(rows, { onConflict: 'user_id,song_id', ignoreDuplicates: true });
        if (error) throw error;
      }
      return NextResponse.json({ success: true });
    }

    if (action === 'create-playlist') {
      const profile = await ensureProfile(database, identity);
      const name = String(body.name || '').trim().slice(0, 120);
      if (!name) return jsonError('Playlist name is required.', 400);

      const { data, error } = await insertPlaylistSafely(database, identity, profile, {
        name,
        description: typeof body.description === 'string' ? body.description.trim().slice(0, 500) : null,
        cover_url: typeof body.cover_url === 'string' ? body.cover_url.trim().slice(0, 2048) : null,
        is_curated: false,
      });
      if (error) throw error;
      return NextResponse.json({ success: true, data: { ...data, songs: [] } });
    }

    if (action === 'update-playlist') {
      const profile = await ensureProfile(database, identity);
      const playlistId = String(body.playlistId || '').trim();
      const name = String(body.name || '').trim().slice(0, 120);
      if (!playlistId) return jsonError('playlistId is required.', 400);
      if (!name) return jsonError('Playlist name is required.', 400);

      const isAdminUser = profile.role === 'admin' || identity.email === ADMIN_EMAIL;
      const { data: existing, error: fetchErr } = await database
        .from('playlists')
        .select('id, user_id, is_curated')
        .eq('id', playlistId)
        .maybeSingle();
      if (fetchErr) throw fetchErr;
      if (!existing || (existing.user_id !== profile.id && !(isAdminUser && existing.is_curated) && !isAdminUser)) {
        return jsonError('Not authorized to edit this playlist.', 403);
      }

      const patch: Record<string, unknown> = { name };
      if ('description' in body) {
        patch.description = typeof body.description === 'string' && body.description.trim()
          ? body.description.trim().slice(0, 500)
          : null;
      }

      const { data, error } = await database
        .from('playlists')
        .update(patch)
        .eq('id', playlistId)
        .select('*')
        .single();
      if (error) throw error;
      return NextResponse.json({ success: true, data });
    }

    if (action === 'delete-playlist') {
      const profile = await ensureProfile(database, identity);
      if (!body.playlistId) return jsonError('playlistId is required.', 400);
      const { error } = await database.from('playlists').delete().eq('id', body.playlistId).eq('user_id', profile.id);
      if (error) throw error;
      return NextResponse.json({ success: true });
    }

    if (action === 'add-playlist-track') {
      const profile = await ensureProfile(database, identity);
      const { playlistId, song } = body;
      if (!playlistId || !song?.id) return jsonError('playlistId and song are required.', 400);

      const isAdminUser = profile.role === 'admin' || identity.email === ADMIN_EMAIL;
      const { data: pl, error: plError } = await database
        .from('playlists')
        .select('user_id, is_curated')
        .eq('id', playlistId)
        .maybeSingle();
      if (plError) throw plError;
      if (!pl || (pl.user_id !== profile.id && !(isAdminUser && pl.is_curated) && !isAdminUser)) {
        return jsonError('Not authorized to edit this playlist.', 403);
      }

      const songId = String(song.id).slice(0, 256);

      // Duplicate prevention
      const { data: existingTrack, error: dupErr } = await database
        .from('playlist_tracks')
        .select('id')
        .eq('playlist_id', playlistId)
        .eq('song_id', songId)
        .limit(1)
        .maybeSingle();
      if (dupErr) throw dupErr;
      if (existingTrack) {
        return NextResponse.json({
          success: true,
          duplicate: true,
          message: 'Song is already in this playlist.',
          data: existingTrack,
        });
      }

      // Compute next position server-side
      const { count } = await database
        .from('playlist_tracks')
        .select('id', { count: 'exact', head: true })
        .eq('playlist_id', playlistId);

      const { data, error } = await database
        .from('playlist_tracks')
        .insert({
          playlist_id: playlistId,
          song_id: songId,
          song_name: String(song.title || song.name || 'Unknown Track').slice(0, 256),
          song_artist: typeof song.artist === 'string' ? song.artist.slice(0, 256) : null,
          song_image: typeof (song.coverUrl || song.image) === 'string' ? String(song.coverUrl || song.image).slice(0, 2048) : null,
          song_url: typeof (song.audioUrl || song.url) === 'string' ? String(song.audioUrl || song.url).slice(0, 2048) : null,
          position: Number.isInteger(body.position) ? body.position : (count ?? 0),
        })
        .select('*')
        .single();
      if (error) throw error;
      return NextResponse.json({ success: true, duplicate: false, data });
    }

    if (action === 'remove-playlist-track') {
      const profile = await ensureProfile(database, identity);
      const { playlistId, songId } = body;
      if (!playlistId || !songId) return jsonError('playlistId and songId are required.', 400);
      const { data: pl } = await database.from('playlists').select('user_id').eq('id', playlistId).maybeSingle();
      if (!pl || (pl.user_id !== profile.id && profile.role !== 'admin')) {
        return jsonError('Not authorized to edit this playlist.', 403);
      }
      const { error } = await database.from('playlist_tracks').delete().eq('playlist_id', playlistId).eq('song_id', String(songId));
      if (error) throw error;
      return NextResponse.json({ success: true });
    }

    // --------------------------------------------------------------------------
    // STRICT ADMIN-ONLY MUTATIONS
    // --------------------------------------------------------------------------
    const adminCheck = await verifyAdminAccess(database, identity);
    if (!adminCheck.ok) return adminCheck.response;
    const adminProfile = adminCheck.profile;

    // --- USER MANAGEMENT ---
    if (action === 'update-role') {
      if (!body.userId || !['user', 'admin'].includes(body.role)) {
        return jsonError('A valid userId and role are required.', 400);
      }
      const { data: target, error: lookupError } = await database.from('profiles').select('email').eq('id', body.userId).maybeSingle();
      if (lookupError) throw lookupError;
      if (!target) return jsonError('User not found.', 404);
      if (target.email?.toLowerCase() === ADMIN_EMAIL) return jsonError('The super admin role cannot be changed.', 400);

      const { data, error } = await database.from('profiles').update({ role: body.role }).eq('id', body.userId).select('*').single();
      if (error) throw error;
      return NextResponse.json({ success: true, data });
    }

    if (action === 'update-tier') {
      if (!body.userId || !['free', 'premium'].includes(body.tier)) {
        return jsonError('A valid userId and tier (free/premium) are required.', 400);
      }
      const { data, error } = await database.from('profiles').update({ tier: body.tier }).eq('id', body.userId).select('*').single();
      if (error) throw error;
      return NextResponse.json({ success: true, data });
    }

    if (action === 'update-suspended') {
      if (!body.userId || typeof body.is_suspended !== 'boolean') {
        return jsonError('A valid userId and is_suspended boolean are required.', 400);
      }
      const { data: target } = await database.from('profiles').select('email').eq('id', body.userId).maybeSingle();
      if (target?.email?.toLowerCase() === ADMIN_EMAIL) return jsonError('The super admin account cannot be suspended.', 400);
      const { data, error } = await database.from('profiles').update({ is_suspended: body.is_suspended }).eq('id', body.userId).select('*').single();
      if (error) throw error;
      return NextResponse.json({ success: true, data });
    }

    if (action === 'delete-user') {
      if (!body.userId) return jsonError('userId is required.', 400);
      const { data: target } = await database.from('profiles').select('email').eq('id', body.userId).maybeSingle();
      if (!target) return jsonError('User not found.', 404);
      if (target.email?.toLowerCase() === ADMIN_EMAIL) return jsonError('The super admin account cannot be deleted.', 400);
      const { error } = await database.from('profiles').delete().eq('id', body.userId);
      if (error) throw error;
      return NextResponse.json({ success: true });
    }

    // --- TRACKS CRUD ---
    if (action === 'create-track') {
      const title = String(body.title || '').trim();
      if (!title) return jsonError('Track title is required.', 400);
      const { data, error } = await database
        .from('tracks')
        .insert({
          title: title.slice(0, 200),
          artist: String(body.artist || 'Unknown Artist').trim().slice(0, 200),
          album: body.album ? String(body.album).trim().slice(0, 200) : null,
          genre: body.genre ? String(body.genre).trim().slice(0, 100) : null,
          cover_url: body.cover_url ? String(body.cover_url).trim().slice(0, 2048) : null,
          audio_url: body.audio_url ? String(body.audio_url).trim().slice(0, 2048) : null,
          saavn_id: body.saavn_id ? String(body.saavn_id).trim().slice(0, 120) : null,
          duration_seconds: Math.max(0, Math.round(Number(body.duration_seconds) || 0)),
          is_featured: Boolean(body.is_featured),
          is_hidden: Boolean(body.is_hidden),
          created_by: adminProfile.id,
        })
        .select('*')
        .single();
      if (error) throw error;
      return NextResponse.json({ success: true, data });
    }

    if (action === 'update-track') {
      if (!body.id) return jsonError('Track ID is required.', 400);
      const patch: Record<string, unknown> = {};
      if (typeof body.title === 'string' && body.title.trim()) patch.title = body.title.trim().slice(0, 200);
      if (typeof body.artist === 'string') patch.artist = body.artist.trim().slice(0, 200) || 'Unknown Artist';
      if ('album' in body) patch.album = body.album ? String(body.album).trim().slice(0, 200) : null;
      if ('genre' in body) patch.genre = body.genre ? String(body.genre).trim().slice(0, 100) : null;
      if ('cover_url' in body) patch.cover_url = body.cover_url ? String(body.cover_url).trim().slice(0, 2048) : null;
      if ('audio_url' in body) patch.audio_url = body.audio_url ? String(body.audio_url).trim().slice(0, 2048) : null;
      if ('saavn_id' in body) patch.saavn_id = body.saavn_id ? String(body.saavn_id).trim().slice(0, 120) : null;
      if ('duration_seconds' in body) patch.duration_seconds = Math.max(0, Math.round(Number(body.duration_seconds) || 0));
      if (typeof body.is_featured === 'boolean') patch.is_featured = body.is_featured;
      if (typeof body.is_hidden === 'boolean') patch.is_hidden = body.is_hidden;

      const { data, error } = await database.from('tracks').update(patch).eq('id', body.id).select('*').single();
      if (error) throw error;
      return NextResponse.json({ success: true, data });
    }

    if (action === 'delete-track') {
      if (!body.id) return jsonError('Track ID is required.', 400);
      const { error } = await database.from('tracks').delete().eq('id', body.id);
      if (error) throw error;
      return NextResponse.json({ success: true });
    }

    // --- FEATURED SECTIONS CRUD ---
    if (action === 'create-featured-section') {
      const title = String(body.title || '').trim();
      const sectionKey = String(body.section_key || title.toLowerCase().replace(/[^a-z0-9]+/g, '_')).slice(0, 80);
      if (!title) return jsonError('Section title is required.', 400);
      const { data, error } = await database
        .from('featured_sections')
        .insert({
          section_key: sectionKey,
          title: title.slice(0, 160),
          subtitle: body.subtitle ? String(body.subtitle).trim().slice(0, 300) : null,
          banner_url: body.banner_url ? String(body.banner_url).trim().slice(0, 2048) : null,
          query_or_playlist_id: body.query_or_playlist_id ? String(body.query_or_playlist_id).trim().slice(0, 256) : null,
          item_type: ['banner', 'playlist', 'section'].includes(body.item_type) ? body.item_type : 'playlist',
          position: Number.isInteger(body.position) ? body.position : 0,
          is_active: body.is_active !== false,
        })
        .select('*')
        .single();
      if (error) throw error;
      return NextResponse.json({ success: true, data });
    }

    if (action === 'update-featured-section') {
      if (!body.id) return jsonError('Section ID is required.', 400);
      const patch: Record<string, unknown> = {};
      if (typeof body.title === 'string' && body.title.trim()) patch.title = body.title.trim().slice(0, 160);
      if ('subtitle' in body) patch.subtitle = body.subtitle ? String(body.subtitle).trim().slice(0, 300) : null;
      if ('banner_url' in body) patch.banner_url = body.banner_url ? String(body.banner_url).trim().slice(0, 2048) : null;
      if ('query_or_playlist_id' in body) patch.query_or_playlist_id = body.query_or_playlist_id ? String(body.query_or_playlist_id).trim().slice(0, 256) : null;
      if (['banner', 'playlist', 'section'].includes(body.item_type)) patch.item_type = body.item_type;
      if (Number.isInteger(body.position)) patch.position = body.position;
      if (typeof body.is_active === 'boolean') patch.is_active = body.is_active;

      const { data, error } = await database.from('featured_sections').update(patch).eq('id', body.id).select('*').single();
      if (error) throw error;
      return NextResponse.json({ success: true, data });
    }

    if (action === 'delete-featured-section') {
      if (!body.id) return jsonError('Section ID is required.', 400);
      const { error } = await database.from('featured_sections').delete().eq('id', body.id);
      if (error) throw error;
      return NextResponse.json({ success: true });
    }

    // --- CURATED PLAYLISTS CRUD ---
    if (action === 'create-curated-playlist') {
      const name = String(body.name || '').trim();
      if (!name) return jsonError('Playlist name is required.', 400);

      const { data, error } = await insertPlaylistSafely(database, identity, adminProfile, {
        name: name.slice(0, 120),
        description: body.description ? String(body.description).trim().slice(0, 500) : null,
        cover_url: body.cover_url ? String(body.cover_url).trim().slice(0, 2048) : null,
        is_curated: true,
      });
      if (error) throw error;
      return NextResponse.json({ success: true, data: { ...data, playlist_tracks: [] } });
    }

    if (action === 'delete-curated-playlist') {
      if (!body.playlistId) return jsonError('playlistId is required.', 400);
      const { error } = await database.from('playlists').delete().eq('id', body.playlistId).eq('is_curated', true);
      if (error) throw error;
      return NextResponse.json({ success: true });
    }

    return jsonError('Unknown admin action.', 404);
  } catch (error) {
    console.error('[admin API] Action failed:', error);
    return jsonError(formatDbError(error, 'Could not complete this request.'), 500);
  }
}

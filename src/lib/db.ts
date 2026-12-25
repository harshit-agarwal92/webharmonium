import { auth } from './firebase';

export interface ApiResult<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface DbSong {
  id: string;
  name?: string;
  artist?: string;
  image?: string;
  url?: string;
  duration_seconds?: number;
  played_at?: string;
  historyId?: string;
}

export interface DbProfile {
  id: string;
  email: string;
  display_name: string;
  avatar_url?: string | null;
  role: 'user' | 'admin';
  tier: 'free' | 'premium';
  is_suspended: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface DbProfileStats {
  likedCount: number;
  playlistsCount: number;
  totalPlays: number;
  totalListeningSeconds: number;
}

export interface DbPlaylist {
  id: string;
  user_id?: string | null;
  name: string;
  description?: string | null;
  cover_url?: string | null;
  is_curated?: boolean;
  created_at?: string;
  songs?: DbSong[];
  playlist_tracks?: Array<{
    id: string;
    song_id: string;
    song_name: string;
    song_artist?: string;
    song_image?: string;
    song_url?: string;
    position?: number;
  }>;
}

export interface DbUser {
  id: string;
  name: string;
  display_name?: string;
  email: string;
  avatar_url?: string | null;
  role: 'user' | 'admin';
  tier: 'free' | 'premium';
  is_suspended: boolean;
  created_at?: string;
  listening_seconds?: number;
  listening_hours?: number;
  playlists_count?: number;
}

export interface DbTrack {
  id: string;
  title: string;
  artist: string;
  album?: string | null;
  genre?: string | null;
  cover_url?: string | null;
  audio_url?: string | null;
  saavn_id?: string | null;
  duration_seconds?: number;
  is_featured: boolean;
  is_hidden: boolean;
  play_count?: number;
  created_at?: string;
  updated_at?: string;
}

export interface DbFeaturedSection {
  id: string;
  section_key: string;
  title: string;
  subtitle?: string | null;
  banner_url?: string | null;
  query_or_playlist_id?: string | null;
  item_type: 'banner' | 'playlist' | 'section';
  position: number;
  is_active: boolean;
  created_at?: string;
}

export interface DbAdminStats {
  usersCount: number;
  tracksCount: number;
  featuredCount: number;
  playlistsCount: number;
  favoritesCount: number;
  playsToday: number;
  playsThisWeek: number;
  totalListeningHours: number;
}

export interface DbAdminAnalytics {
  totalUsers: number;
  totalPlays: number;
  playsThisWeek: number;
  activeListeners: number;
  listenersThisWeek: number;
  totalListeningHours: number;
  popularSongs: Array<{
    id: string;
    name: string;
    artist: string;
    image: string | null;
    plays: number;
    totalSeconds: number;
  }>;
}

async function requestPublicApi<T = unknown>(resource: string, query?: Record<string, string>): Promise<ApiResult<T>> {
  try {
    const params = new URLSearchParams({ resource, ...query });
    const response = await fetch(`/api/admin?${params.toString()}`, { cache: 'no-store' });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      return { success: false, error: result?.error || `Request failed (${response.status}).` };
    }
    return result as ApiResult<T>;
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Network error.',
    };
  }
}

async function requestAuthenticatedApi<T = unknown>(
  resource?: string,
  body?: Record<string, unknown>,
  query?: Record<string, string>
): Promise<ApiResult<T>> {
  try {
    if (auth && typeof auth.authStateReady === 'function') {
      await auth.authStateReady();
    }

    const user = auth?.currentUser;
    if (!user) return { success: false, error: 'Sign in to your account to continue.' };

    const token = await user.getIdToken();
    const params = new URLSearchParams({ ...(resource ? { resource } : {}), ...query });
    const encodedParams = params.toString();
    const queryString = encodedParams ? `?${encodedParams}` : '';
    const response = await fetch(`/api/admin${queryString}`, {
      method: body ? 'POST' : 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      cache: 'no-store',
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      return { success: false, error: result?.error || `Request failed (${response.status}).` };
    }
    return result as ApiResult<T>;
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Could not connect to the database service.',
    };
  }
}

// ============================================================================
// PUBLIC CATALOG & FEATURED CONTENT
// ============================================================================
export async function getPublicTracks(featuredOnly = false): Promise<DbTrack[]> {
  const res = await requestPublicApi<DbTrack[]>('public_tracks', featuredOnly ? { featured: 'true' } : undefined);
  return res.success && Array.isArray(res.data) ? res.data : [];
}

export async function getPublicFeaturedSections(): Promise<DbFeaturedSection[]> {
  const res = await requestPublicApi<DbFeaturedSection[]>('public_featured_sections');
  return res.success && Array.isArray(res.data) ? res.data : [];
}

export async function getPublicCuratedPlaylists(): Promise<DbPlaylist[]> {
  const res = await requestPublicApi<DbPlaylist[]>('public_curated_playlists');
  return res.success && Array.isArray(res.data) ? res.data : [];
}

// Backward-compatible wrapper used in music/page.tsx
export async function getFeaturedContent(section?: string): Promise<DbSong[]> {
  void section;
  const tracks = await getPublicTracks(true);
  return tracks.map((t) => ({
    id: t.saavn_id || t.id,
    name: t.title,
    artist: t.artist,
    image: t.cover_url || '',
    url: t.audio_url || '',
    duration_seconds: t.duration_seconds || 0,
  }));
}

// ============================================================================
// USER PROFILE & SYNC
// ============================================================================
export async function syncUserToSupabase(user: {
  id?: string;
  uid?: string;
  name?: string;
  displayName?: string;
  email: string;
  avatar_url?: string;
  photoURL?: string;
}) {
  const email = (user.email || '').toLowerCase().trim();
  if (!email) return { success: false, error: 'Email is required' };

  return requestAuthenticatedApi<DbProfile>(undefined, {
    action: 'sync-user',
    name: user.name || user.displayName,
    avatarUrl: user.avatar_url || user.photoURL,
  });
}

export async function getMyProfile(): Promise<ApiResult<{ profile: DbProfile; stats: DbProfileStats }>> {
  return requestAuthenticatedApi<{ profile: DbProfile; stats: DbProfileStats }>('profile');
}

export async function updateMyProfile(patch: {
  display_name?: string;
  avatar_url?: string | null;
  tier?: 'free' | 'premium';
}): Promise<ApiResult<DbProfile>> {
  return requestAuthenticatedApi<DbProfile>(undefined, {
    action: 'update-profile',
    ...patch,
  });
}

// ============================================================================
// FAVORITES / LIKED SONGS
// ============================================================================
export async function addFavorite(userId: string, song: DbSong) {
  void userId;
  return requestAuthenticatedApi(undefined, { action: 'set-favorite', favorite: true, song });
}

export async function removeFavorite(userId: string, songId: string) {
  void userId;
  return requestAuthenticatedApi(undefined, { action: 'set-favorite', favorite: false, songId: String(songId) });
}

export async function getFavorites(userId?: string): Promise<DbSong[]> {
  void userId;
  const result = await requestAuthenticatedApi<DbSong[]>('favorites');
  return result.success && Array.isArray(result.data) ? result.data : [];
}

export async function syncLocalFavoritesToSupabase(userId: string) {
  if (typeof window === 'undefined') return;
  const marker = `sargam_favorites_synced_${userId}`;
  if (localStorage.getItem(marker)) return;

  try {
    const raw = localStorage.getItem('sargam_favorites') || localStorage.getItem('masti_favorites') || '[]';
    const stored = JSON.parse(raw);
    const songs = Array.isArray(stored) ? stored.filter((song) => song && (song.id || song.url)).slice(0, 100) : [];
    if (songs.length === 0) {
      localStorage.setItem(marker, 'true');
      return;
    }
    const result = await requestAuthenticatedApi(undefined, { action: 'sync-favorites', songs });
    if (result.success) localStorage.setItem(marker, 'true');
  } catch (error) {
    console.warn('[favorites] Could not sync local favorites:', error);
  }
}

// ============================================================================
// PLAYLISTS
// ============================================================================
export async function getUserPlaylists(userId?: string): Promise<DbPlaylist[]> {
  void userId;
  const result = await requestAuthenticatedApi<DbPlaylist[]>('playlists');
  return result.success && Array.isArray(result.data) ? result.data : [];
}

export async function createPlaylist(name: string, description?: string, cover_url?: string) {
  return requestAuthenticatedApi<DbPlaylist>(undefined, {
    action: 'create-playlist',
    name,
    description,
    cover_url,
  });
}

export async function deletePlaylist(playlistId: string) {
  return requestAuthenticatedApi(undefined, { action: 'delete-playlist', playlistId });
}

export async function addSongToPlaylist(playlistId: string, song: DbSong, position?: number): Promise<ApiResult & { duplicate?: boolean; message?: string }> {
  return requestAuthenticatedApi(undefined, {
    action: 'add-playlist-track',
    playlistId,
    song,
    ...(typeof position === 'number' ? { position } : {}),
  }) as Promise<ApiResult & { duplicate?: boolean; message?: string }>;
}

export async function removeSongFromPlaylist(playlistId: string, songId: string) {
  return requestAuthenticatedApi(undefined, {
    action: 'remove-playlist-track',
    playlistId,
    songId,
  });
}

// ============================================================================
// LISTENING HISTORY & PLAYBACK TRACKING
// ============================================================================
export async function logRecentlyPlayed(userId: string, song: DbSong, durationSeconds = 10): Promise<ApiResult<{ historyId: string }>> {
  void userId;
  if (!song) return { success: false, error: 'Missing song' };

  if (typeof window !== 'undefined') {
    try {
      const stored = JSON.parse(localStorage.getItem('sargam_recently_played') || '[]');
      const filtered = Array.isArray(stored)
        ? stored.filter((s) => (s.id && song.id ? String(s.id) !== String(song.id) : s.name !== song.name))
        : [];
      const updated = [song, ...filtered].slice(0, 30);
      localStorage.setItem('sargam_recently_played', JSON.stringify(updated));
    } catch {}
  }

  if (auth?.currentUser) {
    return requestAuthenticatedApi<{ historyId: string }>(undefined, {
      action: 'log-play',
      song,
      duration_seconds: Math.max(0, Math.round(durationSeconds)),
    });
  }
  return { success: true };
}

export async function updateListeningDuration(historyId: string, durationSeconds: number): Promise<ApiResult> {
  if (!historyId || !auth?.currentUser) return { success: false };
  return requestAuthenticatedApi(undefined, {
    action: 'update-play-duration',
    historyId,
    duration_seconds: Math.max(0, Math.round(durationSeconds)),
  });
}

export async function getRecentlyPlayed(userId?: string): Promise<{ success: boolean; data: DbSong[]; error?: string; fromCache?: boolean }> {
  void userId;

  if (auth?.currentUser) {
    const res = await requestAuthenticatedApi<DbSong[]>('listening_history');
    if (res.success && Array.isArray(res.data)) {
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('sargam_recently_played', JSON.stringify(res.data));
        } catch {}
      }
      return { success: true, data: res.data };
    }
    return { success: false, data: [], error: res.error || 'Failed to load listening history from Supabase.' };
  }

  if (typeof window !== 'undefined') {
    try {
      const stored = JSON.parse(localStorage.getItem('sargam_recently_played') || '[]');
      return { success: true, data: Array.isArray(stored) ? stored : [] };
    } catch {
      return { success: true, data: [] };
    }
  }
  return { success: true, data: [] };
}

// ============================================================================
// ADMIN API HELPERS
// ============================================================================
export async function getAdminStatus() {
  return requestAuthenticatedApi<{ ready: boolean; liveDatabase: boolean; registeredUsersCount?: number }>('status');
}

export async function getAdminStats() {
  return requestAuthenticatedApi<DbAdminStats>('stats');
}

export async function getAdminUsers(): Promise<ApiResult<DbUser[]>> {
  return requestAuthenticatedApi<DbUser[]>('users');
}

export async function updateUserRole(userId: string, newRole: 'user' | 'admin') {
  return requestAuthenticatedApi(undefined, { action: 'update-role', userId, role: newRole });
}

export async function updateUserTier(userId: string, tier: 'free' | 'premium') {
  return requestAuthenticatedApi(undefined, { action: 'update-tier', userId, tier });
}

export async function updateUserSuspended(userId: string, is_suspended: boolean) {
  return requestAuthenticatedApi(undefined, { action: 'update-suspended', userId, is_suspended });
}

export async function deleteUserRecord(userId: string) {
  return requestAuthenticatedApi(undefined, { action: 'delete-user', userId });
}

export async function getAdminTracks(): Promise<ApiResult<DbTrack[]>> {
  return requestAuthenticatedApi<DbTrack[]>('tracks');
}

export async function createTrack(track: Partial<DbTrack>): Promise<ApiResult<DbTrack>> {
  return requestAuthenticatedApi<DbTrack>(undefined, { action: 'create-track', ...track });
}

export async function updateTrack(id: string, patch: Partial<DbTrack>): Promise<ApiResult<DbTrack>> {
  return requestAuthenticatedApi<DbTrack>(undefined, { action: 'update-track', id, ...patch });
}

export async function deleteTrack(id: string): Promise<ApiResult> {
  return requestAuthenticatedApi(undefined, { action: 'delete-track', id });
}

export async function getAdminAnalytics(): Promise<ApiResult<DbAdminAnalytics>> {
  return requestAuthenticatedApi<DbAdminAnalytics>('analytics');
}

export async function getAdminFeaturedSections(): Promise<ApiResult<{ sections: DbFeaturedSection[]; curatedPlaylists: DbPlaylist[] }>> {
  return requestAuthenticatedApi<{ sections: DbFeaturedSection[]; curatedPlaylists: DbPlaylist[] }>('featured_sections');
}

export async function createFeaturedSection(section: Partial<DbFeaturedSection>): Promise<ApiResult<DbFeaturedSection>> {
  return requestAuthenticatedApi<DbFeaturedSection>(undefined, { action: 'create-featured-section', ...section });
}

export async function updateFeaturedSection(id: string, patch: Partial<DbFeaturedSection>): Promise<ApiResult<DbFeaturedSection>> {
  return requestAuthenticatedApi<DbFeaturedSection>(undefined, { action: 'update-featured-section', id, ...patch });
}

export async function deleteFeaturedSection(id: string): Promise<ApiResult> {
  return requestAuthenticatedApi(undefined, { action: 'delete-featured-section', id });
}

export async function createCuratedPlaylist(playlist: { name: string; description?: string; cover_url?: string }): Promise<ApiResult<DbPlaylist>> {
  return requestAuthenticatedApi<DbPlaylist>(undefined, { action: 'create-curated-playlist', ...playlist });
}

export async function deleteCuratedPlaylist(playlistId: string): Promise<ApiResult> {
  return requestAuthenticatedApi(undefined, { action: 'delete-curated-playlist', playlistId });
}

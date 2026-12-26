import Constants from 'expo-constants';
import {
  dedupeTracks,
  isDeezerPreviewUrl,
  normalizeAudioUrl,
  normalizeTrack,
  type FeaturedSection,
  type ProfileStats,
  type SargamTrack,
  type SearchResponse,
  type UserPlaylist,
  type UserProfile,
} from '@/types/music';

const BASE_URL = (
  process.env.EXPO_PUBLIC_API_BASE_URL ||
  (Constants.expoConfig?.extra?.apiBaseUrl as string | undefined) ||
  'https://music-sargam.vercel.app'
).replace(/\/+$/, '');

export function getApiBaseUrl(): string {
  return BASE_URL;
}

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string })?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

/**
 * Fetches paginated discovery categories from the existing /api/database endpoint.
 */
export async function fetchCategory(
  category: 'trending' | 'charts' | 'new' | 'artists' | 'recently_added' | 'recommended',
  offset = 0,
  limit = 20
): Promise<SargamTrack[]> {
  const data = await fetchJson<{ success: boolean; data?: Array<Record<string, unknown>> }>(
    `/api/database?category=${encodeURIComponent(category)}&offset=${offset}&limit=${limit}`
  );
  return Array.isArray(data.data) ? dedupeTracks(data.data) : [];
}

/**
 * Fetches dynamic homepage sections managed in Supabase via /api/admin.
 */
export async function fetchFeaturedSections(): Promise<FeaturedSection[]> {
  try {
    const data = await fetchJson<{ success: boolean; data?: FeaturedSection[] }>(
      '/api/admin?resource=public_featured_sections'
    );
    return Array.isArray(data.data) ? data.data : [];
  } catch {
    return [];
  }
}

/**
 * Searches songs using the existing unified /api/songs endpoint.
 * Note: For pure native playback (no WebView), we preserve direct playable streams
 * (saavn/deezer/custom) and avoid embedding YouTube WebViews.
 */
export async function searchSongs(query: string, signal?: AbortSignal): Promise<SearchResponse> {
  const trimmed = query.trim();
  const data = await fetchJson<{
    success: boolean;
    results?: Array<Record<string, unknown>>;
    groups?: {
      artists?: Array<Record<string, unknown>>;
      songs?: Array<Record<string, unknown>>;
      related?: Array<Record<string, unknown>>;
    };
  }>(`/api/songs?query=${encodeURIComponent(trimmed || '@trending')}&limit=40`, { signal });

  const results = Array.isArray(data.results) ? dedupeTracks(data.results) : [];
  const groups = {
    artists: Array.isArray(data.groups?.artists) ? dedupeTracks(data.groups.artists) : [],
    songs: Array.isArray(data.groups?.songs) ? dedupeTracks(data.groups.songs) : [],
    related: Array.isArray(data.groups?.related) ? dedupeTracks(data.groups.related) : [],
  };

  return { success: true, results, groups };
}

export interface StreamResolutionResult {
  url: string | null;
  source?: 'cached' | 'saavn' | 'deezer';
  isPreview?: boolean;
  duration?: number;
  error?: string;
}

/**
 * Resolves a direct native-playable full-length stream URL (MP4/M4A/MP3) from JioSaavn first,
 * and only falls back to Deezer's 30-second preview as a clearly marked last resort
 * (NO WebView / NO YouTube extraction).
 *
 * When a track originates from Deezer (or has a Deezer preview URL), it is NEVER treated
 * as a full cached song — we always attempt to resolve a full-length JioSaavn match first.
 * When forceRefresh is true, skips track.audioUrl and re-queries the resolvers.
 */
export async function resolveNativeStreamWithDetails(
  track: SargamTrack,
  options?: { forceRefresh?: boolean }
): Promise<StreamResolutionResult> {
  const forceRefresh = Boolean(options?.forceRefresh);
  const cachedUrl = normalizeAudioUrl(track.audioUrl || '');
  const cachedIsDeezerPreview =
    track.source === 'deezer' || isDeezerPreviewUrl(cachedUrl);

  if (!forceRefresh && cachedUrl && !cachedIsDeezerPreview) {
    return {
      url: cachedUrl,
      source: 'cached',
      isPreview: Boolean(track.isPreview),
      duration: track.duration > 0 ? track.duration : undefined,
    };
  }

  const failures: string[] = [];

  try {
    const idParam =
      track.source === 'deezer' ? '' : `&id=${encodeURIComponent(track.id)}`;
    const saavn = await fetchJson<{
      url?: string;
      track?: { duration?: number | string };
    }>(
      `/api/stream/saavn?title=${encodeURIComponent(track.title)}&artist=${encodeURIComponent(track.artist)}${idParam}`
    );
    const saavnUrl = normalizeAudioUrl(saavn?.url || '');
    if (saavnUrl) {
      const saavnDuration = Number(saavn?.track?.duration || 0) || undefined;
      return {
        url: saavnUrl,
        source: 'saavn',
        isPreview: false,
        duration: saavnDuration,
      };
    }
    failures.push('JioSaavn returned no valid full-track audio URL');
  } catch (err) {
    failures.push(`JioSaavn: ${err instanceof Error ? err.message : 'failed'}`);
  }

  // Last-resort fallback: clearly identified 30-second Deezer preview clip
  try {
    const deezer = await fetchJson<{ url?: string }>(
      `/api/stream/deezer?title=${encodeURIComponent(track.title)}&artist=${encodeURIComponent(track.artist)}`
    );
    const deezerUrl = normalizeAudioUrl(deezer?.url || '');
    if (deezerUrl) {
      return {
        url: deezerUrl,
        source: 'deezer',
        isPreview: true,
        duration: 30,
      };
    }
    failures.push('Deezer returned no valid preview URL');
  } catch (err) {
    failures.push(`Deezer: ${err instanceof Error ? err.message : 'failed'}`);
  }

  // If Deezer resolver failed and the track already carried a Deezer preview URL, use it only as a marked preview
  if (!forceRefresh && cachedUrl && cachedIsDeezerPreview) {
    return {
      url: cachedUrl,
      source: 'deezer',
      isPreview: true,
      duration: 30,
    };
  }

  const errorMessage = failures.join('; ') || 'No playable stream found';
  if (__DEV__) {
    console.warn(`[StreamResolver] Failed for "${track.title}": ${errorMessage}`);
  }
  return { url: null, error: errorMessage };
}

export async function resolveNativeStreamUrl(
  track: SargamTrack,
  options?: { forceRefresh?: boolean }
): Promise<string | null> {
  const result = await resolveNativeStreamWithDetails(track, options);
  return result.url;
}

/**
 * Authenticated /api/admin helpers reusing the existing Firebase ID token flow.
 */
export async function fetchMyProfile(idToken: string): Promise<{ profile: UserProfile; stats: ProfileStats } | null> {
  const res = await fetchJson<{ success: boolean; data?: { profile: UserProfile; stats: ProfileStats } }>(
    '/api/admin?resource=profile',
    { headers: { Authorization: `Bearer ${idToken}` } }
  );
  return res.data || null;
}

export async function fetchMyFavorites(idToken: string): Promise<SargamTrack[]> {
  const res = await fetchJson<{ success: boolean; data?: Array<Record<string, unknown>> }>(
    '/api/admin?resource=favorites',
    { headers: { Authorization: `Bearer ${idToken}` } }
  );
  return Array.isArray(res.data) ? dedupeTracks(res.data) : [];
}

export async function fetchMyPlaylists(idToken: string): Promise<UserPlaylist[]> {
  const res = await fetchJson<{
    success: boolean;
    data?: Array<{
      id: string;
      user_id?: string | null;
      name: string;
      description?: string | null;
      cover_url?: string | null;
      is_curated?: boolean;
      songs?: Array<Record<string, unknown>>;
    }>;
  }>('/api/admin?resource=playlists', {
    headers: { Authorization: `Bearer ${idToken}` },
  });

  if (!Array.isArray(res.data)) return [];
  return res.data.map((pl) => ({
    id: pl.id,
    user_id: pl.user_id,
    name: pl.name,
    description: pl.description,
    cover_url: pl.cover_url,
    is_curated: Boolean(pl.is_curated),
    songs: Array.isArray(pl.songs)
      ? pl.songs.map((s) => normalizeTrack(s)).filter((s): s is SargamTrack => s !== null)
      : [],
  }));
}

export async function createPlaylist(
  idToken: string,
  input: { name: string; description?: string; cover_url?: string }
): Promise<UserPlaylist> {
  const res = await fetchJson<{
    success: boolean;
    data?: {
      id: string;
      user_id?: string | null;
      name: string;
      description?: string | null;
      cover_url?: string | null;
      is_curated?: boolean;
      songs?: Array<Record<string, unknown>>;
    };
  }>('/api/admin', {
    method: 'POST',
    headers: { Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({
      action: 'create-playlist',
      name: input.name.trim(),
      description: input.description?.trim() || undefined,
      cover_url: input.cover_url?.trim() || undefined,
    }),
  });

  if (!res.data?.id) {
    throw new Error('Could not create playlist.');
  }

  return {
    id: res.data.id,
    user_id: res.data.user_id,
    name: res.data.name,
    description: res.data.description,
    cover_url: res.data.cover_url,
    is_curated: Boolean(res.data.is_curated),
    songs: Array.isArray(res.data.songs)
      ? res.data.songs.map((s) => normalizeTrack(s)).filter((s): s is SargamTrack => s !== null)
      : [],
  };
}

export interface AddTrackResult {
  success: boolean;
  duplicate: boolean;
  message?: string;
}

export async function addTrackToPlaylist(
  idToken: string,
  playlistId: string,
  track: SargamTrack
): Promise<AddTrackResult> {
  const res = await fetchJson<{
    success: boolean;
    duplicate?: boolean;
    message?: string;
  }>('/api/admin', {
    method: 'POST',
    headers: { Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({
      action: 'add-playlist-track',
      playlistId,
      song: {
        id: track.id,
        title: track.title,
        name: track.title,
        artist: track.artist,
        coverUrl: track.coverUrl,
        image: track.coverUrl,
        audioUrl: track.audioUrl,
        url: track.audioUrl,
      },
    }),
  });

  return {
    success: Boolean(res.success),
    duplicate: Boolean(res.duplicate),
    message: res.message,
  };
}

export async function updatePlaylist(
  idToken: string,
  playlistId: string,
  input: { name: string; description?: string | null }
): Promise<{ id: string; name: string; description?: string | null }> {
  const res = await fetchJson<{
    success: boolean;
    data?: { id: string; name: string; description?: string | null };
  }>('/api/admin', {
    method: 'POST',
    headers: { Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({
      action: 'update-playlist',
      playlistId,
      name: input.name.trim(),
      ...('description' in input ? { description: input.description } : {}),
    }),
  });

  if (!res.data?.id) {
    throw new Error('Could not update playlist.');
  }
  return res.data;
}

export async function deletePlaylist(
  idToken: string,
  playlistId: string
): Promise<boolean> {
  const res = await fetchJson<{ success: boolean }>('/api/admin', {
    method: 'POST',
    headers: { Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({
      action: 'delete-playlist',
      playlistId,
    }),
  });
  return Boolean(res.success);
}

export async function removeTrackFromPlaylist(
  idToken: string,
  playlistId: string,
  songId: string
): Promise<boolean> {
  const res = await fetchJson<{ success: boolean }>('/api/admin', {
    method: 'POST',
    headers: { Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({
      action: 'remove-playlist-track',
      playlistId,
      songId,
    }),
  });
  return Boolean(res.success);
}

export async function setFavorite(
  idToken: string,
  track: SargamTrack,
  favorite: boolean
): Promise<boolean> {
  const res = await fetchJson<{ success: boolean }>('/api/admin', {
    method: 'POST',
    headers: { Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({
      action: 'set-favorite',
      songId: track.id,
      favorite,
      song: {
        id: track.id,
        name: track.title,
        artist: track.artist,
        image: track.coverUrl,
        url: track.audioUrl,
      },
    }),
  });
  return Boolean(res.success);
}

export async function logPlayToBackend(
  idToken: string,
  track: SargamTrack,
  durationSeconds = 10
): Promise<string | null> {
  try {
    const res = await fetchJson<{ success: boolean; data?: { historyId?: string } }>('/api/admin', {
      method: 'POST',
      headers: { Authorization: `Bearer ${idToken}` },
      body: JSON.stringify({
        action: 'log-play',
        song: {
          id: track.id,
          name: track.title,
          artist: track.artist,
          image: track.coverUrl,
          url: track.audioUrl,
        },
        duration_seconds: Math.max(0, Math.round(durationSeconds)),
      }),
    });
    return res.data?.historyId || null;
  } catch {
    return null;
  }
}

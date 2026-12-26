import Constants from 'expo-constants';
import {
  dedupeTracks,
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
  error?: string;
}

/**
 * Resolves a direct native-playable stream URL (MP4/M4A/MP3) from JioSaavn first,
 * then Deezer for ExoPlayer background playback (NO WebView / NO YouTube extraction).
 * When forceRefresh is true, skips track.audioUrl and re-queries the resolvers.
 */
export async function resolveNativeStreamWithDetails(
  track: SargamTrack,
  options?: { forceRefresh?: boolean }
): Promise<StreamResolutionResult> {
  const forceRefresh = Boolean(options?.forceRefresh);

  if (!forceRefresh) {
    const cachedUrl = normalizeAudioUrl(track.audioUrl || '');
    if (cachedUrl) {
      return { url: cachedUrl, source: 'cached' };
    }
  }

  const failures: string[] = [];

  try {
    const saavn = await fetchJson<{ url?: string }>(
      `/api/stream/saavn?title=${encodeURIComponent(track.title)}&artist=${encodeURIComponent(track.artist)}&id=${encodeURIComponent(track.id)}`
    );
    const saavnUrl = normalizeAudioUrl(saavn?.url || '');
    if (saavnUrl) {
      return { url: saavnUrl, source: 'saavn' };
    }
    failures.push('JioSaavn returned no valid audio URL');
  } catch (err) {
    failures.push(`JioSaavn: ${err instanceof Error ? err.message : 'failed'}`);
  }

  try {
    const deezer = await fetchJson<{ url?: string }>(
      `/api/stream/deezer?title=${encodeURIComponent(track.title)}&artist=${encodeURIComponent(track.artist)}`
    );
    const deezerUrl = normalizeAudioUrl(deezer?.url || '');
    if (deezerUrl) {
      return { url: deezerUrl, source: 'deezer' };
    }
    failures.push('Deezer returned no valid audio URL');
  } catch (err) {
    failures.push(`Deezer: ${err instanceof Error ? err.message : 'failed'}`);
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

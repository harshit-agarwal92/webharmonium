export interface SargamTrack {
  readonly id: string;
  readonly title: string;
  readonly artist: string;
  readonly album: string;
  readonly coverUrl: string;
  readonly audioUrl: string;
  readonly duration: number;
  readonly source: 'saavn' | 'deezer' | 'spotify' | 'custom' | 'youtube' | string;
  readonly genre?: string;
  readonly mood?: string;
  readonly language?: string;
  readonly playCount?: number;
  readonly trendingScore?: number;
  readonly isPreview?: boolean;
}

export interface SearchGroups {
  artists: SargamTrack[];
  songs: SargamTrack[];
  related: SargamTrack[];
}

export interface SearchResponse {
  success: boolean;
  results: SargamTrack[];
  groups: SearchGroups;
}

export interface FeaturedSection {
  id: string;
  title: string;
  subtitle?: string | null;
  banner_url?: string | null;
  query_or_playlist_id?: string | null;
  item_type?: 'banner' | 'playlist' | 'section';
}

export interface UserProfile {
  id: string;
  email: string;
  display_name: string;
  avatar_url?: string | null;
  role: 'user' | 'admin';
  tier: 'free' | 'premium';
  is_suspended?: boolean;
  created_at?: string;
}

export interface ProfileStats {
  likedCount: number;
  playlistsCount: number;
  totalPlays: number;
  totalListeningSeconds: number;
}

export interface UserPlaylist {
  id: string;
  user_id?: string | null;
  name: string;
  description?: string | null;
  cover_url?: string | null;
  is_curated?: boolean;
  songs: SargamTrack[];
}

const NON_DIRECT_AUDIO_HOST_RE = /(?:^|\.)(?:youtube\.com|youtu\.be|music\.youtube\.com|open\.spotify\.com)$/i;
const DEEZER_PREVIEW_RE = /cdns-preview|dzcdn\.net\/.*preview|\/preview\.mp3/i;

/**
 * Returns true if a URL is a Deezer 30-second preview clip rather than a full track.
 */
export function isDeezerPreviewUrl(url: string): boolean {
  if (!url) return false;
  return DEEZER_PREVIEW_RE.test(url);
}

/**
 * Returns true if a CloudFront-signed audio URL has an Expires parameter that is
 * already expired (or within 30s of expiring).
 */
export function isSignedAudioUrlExpired(url: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    const expires = parsed.searchParams.get('Expires');
    if (!expires) return false;
    const expiresSec = Number(expires);
    if (!Number.isFinite(expiresSec) || expiresSec <= 0) return false;
    return expiresSec <= Math.floor(Date.now() / 1000) + 30;
  } catch {
    return false;
  }
}

/**
 * Checks that a URL is a direct HTTP(S) audio candidate and NOT a webpage
 * URL (such as YouTube or Spotify web links) that ExoPlayer cannot stream.
 */
export function isDirectNativeAudioUrl(url: string): boolean {
  if (!url || !/^https?:\/\//i.test(url)) return false;
  try {
    const parsed = new URL(url);
    return !NON_DIRECT_AUDIO_HOST_RE.test(parsed.hostname);
  } catch {
    return false;
  }
}

/**
 * Upgrades http:// to https:// (Android release/preview builds block cleartext
 * HTTP by default) and rejects non-direct webpage URLs.
 */
export function normalizeAudioUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!isDirectNativeAudioUrl(trimmed)) return '';
  return trimmed.replace(/^http:\/\//i, 'https://');
}

export function normalizeTrack(raw: Record<string, unknown> | null | undefined): SargamTrack | null {
  if (!raw || typeof raw !== 'object') return null;

  const title = String(raw.title || raw.name || 'Unknown Track').trim();
  const artist = String(raw.artist || 'Unknown Artist').trim();
  const audioUrl = normalizeAudioUrl(String(raw.audioUrl || raw.url || ''));
  const rawCover = String(raw.coverUrl || raw.image || '').trim();
  const coverUrl =
    rawCover &&
    !rawCover.includes('artist-default-music.png') &&
    !rawCover.includes('/images/cover//') &&
    rawCover.startsWith('http')
      ? rawCover.replace(/^http:\/\//i, 'https://')
      : '';

  const id = String(
    raw.id || raw.saavn_id || (audioUrl ? `url-${audioUrl}` : `${title}-${artist}`)
  ).trim();

  if (!id) return null;

  return Object.freeze({
    id,
    title,
    artist,
    album: String(raw.album || 'Single').trim(),
    coverUrl,
    audioUrl,
    duration: Number(raw.duration || raw.duration_seconds || 0) || 0,
    source: String(raw.source || 'saavn').trim(),
    genre: typeof raw.genre === 'string' ? raw.genre : undefined,
    mood: typeof raw.mood === 'string' ? raw.mood : undefined,
    language: typeof raw.language === 'string' ? raw.language : undefined,
    playCount: Number(raw.playCount || raw.play_count || 0) || undefined,
    trendingScore: Number(raw.trendingScore || 0) || undefined,
  });
}

export function dedupeTracks(items: Array<Record<string, unknown>>): SargamTrack[] {
  const seen = new Set<string>();
  const out: SargamTrack[] = [];
  for (const item of items) {
    const t = normalizeTrack(item);
    if (!t || seen.has(t.id)) continue;
    seen.add(t.id);
    out.push(t);
  }
  return out;
}

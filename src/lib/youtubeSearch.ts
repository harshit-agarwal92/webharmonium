import { SongResult } from './providers/types';

export interface YouTubeTrackResult extends SongResult {
  source: 'youtube';
  title: string;
  coverUrl: string;
  duration: number;
  videoId: string;
}

/** Decode common HTML entities returned by YouTube Data API v3 snippets */
function decodeHtmlEntities(input: string): string {
  return (input || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'");
}

/** Parse ISO 8601 duration (e.g. PT3M45S) into seconds */
function parseIsoDuration(iso?: string): number {
  if (!iso || typeof iso !== 'string') return 0;
  const match = iso.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i);
  if (!match) return 0;
  const hours = parseInt(match[1] || '0', 10);
  const mins = parseInt(match[2] || '0', 10);
  const secs = parseInt(match[3] || '0', 10);
  return hours * 3600 + mins * 60 + secs;
}

/** Clean noisy suffixes like "(Official Video)" for cleaner title/artist matching */
function cleanVideoTitle(rawTitle: string, channelTitle: string): { title: string; artist: string } {
  const decoded = decodeHtmlEntities(rawTitle).trim();
  const cleanChannel = decodeHtmlEntities(channelTitle)
    .replace(/\s*-\s*Topic$/i, '')
    .replace(/\s*VEVO$/i, '')
    .replace(/\s*Official$/i, '')
    .trim();

  // Strip common bracketed video tags
  const stripped = decoded
    .replace(/\s*[\[(](?:official\s*(?:music\s*)?video|official\s*audio|lyric(?:s|al)?\s*video|full\s*(?:song|video)|4k|hd|mv|audio|video\s*song)[\])]/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  // Split "Artist - Song Title" when present
  const parts = stripped.split(/\s+[-–—|]\s+/);
  if (parts.length >= 2 && parts[0].length <= 40 && parts[1].length >= 2) {
    return {
      artist: parts[0].trim(),
      title: parts[1].trim(),
    };
  }

  return {
    title: stripped || decoded || 'Unknown Track',
    artist: cleanChannel || 'YouTube Artist',
  };
}

/**
 * Server-side YouTube Data API v3 search.
 * Strictly reads process.env.YOUTUBE_API_KEY (never exposed to client).
 */
export async function searchYouTubeVideos(
  query: string,
  maxResults: number = 8
): Promise<YouTubeTrackResult[]> {
  const apiKey = process.env.YOUTUBE_API_KEY?.trim();
  const trimmed = (query || '').trim();
  if (!apiKey || !trimmed) {
    return [];
  }

  try {
    const safeMax = Math.min(15, Math.max(1, maxResults));
    const searchParams = new URLSearchParams({
      part: 'snippet',
      type: 'video',
      videoCategoryId: '10', // Music category
      videoEmbeddable: 'true',
      maxResults: String(safeMax),
      q: trimmed,
      key: apiKey,
    });

    const searchRes = await fetch(`https://www.googleapis.com/youtube/v3/search?${searchParams.toString()}`, {
      cache: 'no-store',
    });

    if (!searchRes.ok) {
      console.warn(`[YouTube Search] API returned status ${searchRes.status}`);
      return [];
    }

    const searchData = await searchRes.json();
    const items = Array.isArray(searchData?.items) ? searchData.items : [];
    const videoIds = items
      .map((item: any) => item?.id?.videoId)
      .filter((id: unknown): id is string => typeof id === 'string' && id.length > 0);

    if (videoIds.length === 0) return [];

    // Batch fetch durations in a single API request
    const durations = new Map<string, number>();
    try {
      const videoParams = new URLSearchParams({
        part: 'contentDetails',
        id: videoIds.join(','),
        key: apiKey,
      });
      const detailsRes = await fetch(`https://www.googleapis.com/youtube/v3/videos?${videoParams.toString()}`, {
        cache: 'no-store',
      });
      if (detailsRes.ok) {
        const detailsData = await detailsRes.json();
        for (const v of detailsData?.items || []) {
          if (v?.id) {
            durations.set(String(v.id), parseIsoDuration(v?.contentDetails?.duration));
          }
        }
      }
    } catch {
      // Non-fatal: durations will default to 0 and update dynamically from IFrame player
    }

    return items
      .map((item: any): YouTubeTrackResult | null => {
        const videoId = item?.id?.videoId;
        if (!videoId) return null;

        const snippet = item?.snippet || {};
        const { title, artist } = cleanVideoTitle(snippet.title || '', snippet.channelTitle || '');
        const coverUrl =
          snippet.thumbnails?.high?.url ||
          snippet.thumbnails?.medium?.url ||
          snippet.thumbnails?.default?.url ||
          `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

        return {
          id: `yt-${videoId}`,
          source: 'youtube',
          name: title,
          title,
          artist,
          album: 'YouTube Music',
          image: coverUrl,
          coverUrl,
          duration: durations.get(videoId) || 0,
          videoId,
          url: '',
        };
      })
      .filter((track: YouTubeTrackResult | null): track is YouTubeTrackResult => track !== null);
  } catch (error) {
    console.error('[YouTube Search] Request failed:', error);
    return [];
  }
}

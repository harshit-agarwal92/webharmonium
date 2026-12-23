import { NextResponse } from 'next/server';
import { SpotifyProvider } from '@/lib/providers/spotify';
import { SaavnProvider } from '@/lib/providers/saavn';
import { DeezerProvider } from '@/lib/providers/deezer';
import { getMatchKey, mergeResults, rankAndGroupSearchResults, scoreSongRelevance } from '@/lib/providers/merge';
import { searchYouTubeVideos, type YouTubeTrackResult } from '@/lib/youtubeSearch';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawQuery = (searchParams.get('query') || searchParams.get('q') || '').trim();
  const limitParam = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '50', 10) || 50));
  const pageParam = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
  const isTrending = !rawQuery || rawQuery === '@trending';

  const query = isTrending ? 'Latest Bollywood Hits 2024' : rawQuery;

  const spotify = new SpotifyProvider();
  const saavn = new SaavnProvider();
  const deezer = new DeezerProvider();

  // 1. Always search JioSaavn first (direct audio + clean covers)
  const [saavnResults, spotifyResults, deezerResults] = await Promise.all([
    saavn.search(query, isTrending, limitParam, pageParam).catch((e) => { console.error(e); return []; }),
    spotify.search(rawQuery, isTrending).catch((e) => { console.error(e); return []; }),
    deezer.search(query, isTrending).catch((e) => { console.error(e); return []; }),
  ]);

  const merged = mergeResults([saavnResults, deezerResults, spotifyResults]);

  if (isTrending) {
    return NextResponse.json({
      success: true,
      results: merged,
      groups: { artists: [], songs: merged, related: [] },
      moreResults: [],
      usedYouTubeFallback: false,
    });
  }

  const { results, groups } = rankAndGroupSearchResults(merged, rawQuery);

  // 2. Check if JioSaavn has an exact match or >= 3 good matches
  const saavnScored = saavnResults.map((song) => ({
    song,
    ...scoreSongRelevance(song, rawQuery),
  }));
  const hasExactMatch = saavnScored.some((s) => s.score >= 800);
  const goodSaavnCount = saavnScored.filter((s) => s.score >= 400).length;
  const shouldFallbackToYouTube = !hasExactMatch || goodSaavnCount < 3;

  // 3. Automatically call YouTube Data API v3 fallback when JioSaavn is weak/empty
  let moreResults: YouTubeTrackResult[] = [];
  if (shouldFallbackToYouTube && process.env.YOUTUBE_API_KEY?.trim()) {
    const ytRaw = await searchYouTubeVideos(rawQuery, 8);

    // Deduplicate against primary results by both unique id and normalized title|artist key
    const existingIds = new Set(results.map((r) => String(r.id)));
    const existingKeys = new Set(results.map((r) => getMatchKey(r)));

    const seenYtIds = new Set<string>();
    moreResults = ytRaw.filter((yt) => {
      if (existingIds.has(yt.id) || seenYtIds.has(yt.videoId)) return false;
      const key = getMatchKey(yt);
      if (existingKeys.has(key)) return false;
      seenYtIds.add(yt.videoId);
      existingIds.add(yt.id);
      existingKeys.add(key);
      return true;
    });
  }

  return NextResponse.json({
    success: true,
    results,
    groups,
    moreResults,
    usedYouTubeFallback: moreResults.length > 0,
  });
}

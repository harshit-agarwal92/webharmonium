import { NextResponse } from 'next/server';
import { SpotifyProvider } from '@/lib/providers/spotify';
import { SaavnProvider } from '@/lib/providers/saavn';
import { DeezerProvider } from '@/lib/providers/deezer';
import { mergeResults, rankAndGroupSearchResults, scoreSongRelevance } from '@/lib/providers/merge';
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

  const primaryMerged = mergeResults([saavnResults, deezerResults, spotifyResults]);

  if (isTrending) {
    return NextResponse.json({
      success: true,
      results: primaryMerged,
      groups: { artists: [], songs: primaryMerged, related: [] },
      moreResults: [],
    });
  }

  const isDebug = process.env.NODE_ENV !== 'production' || searchParams.get('debug') === '1';

  // 2. Check if JioSaavn has a strong exact match (+100)
  const saavnScored = saavnResults.map((song) => ({
    song,
    ...scoreSongRelevance(song, rawQuery),
  }));
  const hasExactMatch = saavnScored.some((s) => s.score >= 100 && s.bucket === 'songs');
  const goodSaavnCount = saavnScored.filter((s) => s.score >= 50 && s.bucket === 'songs').length;
  const shouldFetchFallback = !hasExactMatch || goodSaavnCount < 3;

  // 3. Merge primary + fallback results into ONE array first, then deduplicate and score/sort together
  let fallbackResults: YouTubeTrackResult[] = [];
  if (shouldFetchFallback && process.env.YOUTUBE_API_KEY?.trim()) {
    fallbackResults = await searchYouTubeVideos(rawQuery, 8);
  }

  const combined = mergeResults([primaryMerged, fallbackResults]);
  const { results, groups, scored } = rankAndGroupSearchResults(combined, rawQuery);

  if (isDebug) {
    console.log(
      `[Search Debug] Top 5 scored results for "${rawQuery}":`,
      scored.slice(0, 5).map((entry, idx) => ({
        rank: idx + 1,
        title: entry.song.name,
        artist: entry.song.artist,
        source: entry.song.source,
        score: entry.score,
        bucket: entry.bucket,
      }))
    );
  }

  return NextResponse.json({
    success: true,
    results,
    groups,
    moreResults: [],
  });
}

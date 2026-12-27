import { NextResponse } from 'next/server';
import { SaavnApiError, isSignedAudioUrlExpired, searchSaavn } from '@/lib/providers/saavn';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const title = (searchParams.get('title') || '').trim();
  const artist = (searchParams.get('artist') || '').trim();
  const id = (searchParams.get('id') || '').trim();

  // Search by title + artist as primary query, fallback to id or title
  const query = `${title} ${artist}`.trim() || title || id;
  if (!query) {
    return NextResponse.json({ error: 'Missing query parameters' }, { status: 400 });
  }

  try {
    const results = await searchSaavn(query, 20, 1, { throwOnError: true });
    if (results && results.length > 0) {
      let track = id ? results.find((t: any) => t.id === id) : undefined;
      if (!track && title) {
        // Find best match by title substring
        track = results.find((t: any) => t.name?.toLowerCase().includes(title.toLowerCase()));
      }
      if (!track) track = results[0];

      if (track && track.url && !isSignedAudioUrlExpired(track.url)) {
        return NextResponse.json({
          url: track.url,
          source: 'saavn',
          isPreview: false,
          duration: Number(track.duration) || 0,
          track,
        });
      }
    }
    return NextResponse.json(
      { error: 'No full-length JioSaavn stream URL found for this track.' },
      { status: 404 }
    );
  } catch (e: any) {
    const status = e instanceof SaavnApiError ? e.status : 500;
    console.error('[SaavnStreamResolver] Error:', e?.message || e);
    return NextResponse.json(
      {
        error:
          e instanceof SaavnApiError
            ? e.message
            : 'JioSaavn stream resolution failed.',
        rateLimited: status === 429,
      },
      { status }
    );
  }
}

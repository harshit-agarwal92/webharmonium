import { NextResponse } from 'next/server';
import { searchYouTubeVideos } from '@/lib/youtubeSearch';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get('q') || searchParams.get('query') || '').trim();

  if (!q) {
    return NextResponse.json({ success: true, results: [] });
  }

  if (!process.env.YOUTUBE_API_KEY?.trim()) {
    return NextResponse.json(
      { success: false, error: 'YOUTUBE_API_KEY is not configured on the server.', results: [] },
      { status: 503 }
    );
  }

  const results = await searchYouTubeVideos(q, 8);
  return NextResponse.json({
    success: true,
    results,
  });
}

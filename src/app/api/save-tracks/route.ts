import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

const ADMIN_EMAIL = 'aggarwalharshit345@gmail.com';

async function isAuthorizedAdmin(request: Request): Promise<boolean> {
  const token = request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY || '';
  if (!token || !apiKey) return false;

  try {
    const response = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: token }),
        cache: 'no-store',
      }
    );
    if (!response.ok) return false;
    const payload = await response.json();
    const email = String(payload?.users?.[0]?.email || '').toLowerCase().trim();
    return email === ADMIN_EMAIL;
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  const authorized = await isAuthorizedAdmin(request);
  if (!authorized) {
    return NextResponse.json({ success: false, error: 'Admin authorization required.' }, { status: 403 });
  }

  try {
    const tracks = await request.json();
    if (!Array.isArray(tracks)) {
      return NextResponse.json({ success: false, error: 'Payload must be an array of tracks.' }, { status: 400 });
    }

    const filePath = path.join(process.cwd(), 'public', 'spotify_playlist.json');
    fs.writeFileSync(filePath, JSON.stringify(tracks, null, 2));

    return NextResponse.json({ success: true, savedCount: tracks.length });
  } catch (error) {
    console.error('[save-tracks] Failed to save tracks:', error);
    return NextResponse.json({ success: false, error: 'Failed to save tracks.' }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { SaavnApiError, isSignedAudioUrlExpired, searchSaavn } from "@/lib/providers/saavn";
import { searchDeezer } from "@/lib/providers/deezer";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  const videoId = searchParams.get("id");
  const title = searchParams.get("title") || "";
  const artist = searchParams.get("artist") || "";
  const allowPreview = searchParams.get("allowPreview") === "1";

  if (!videoId && !title) {
    return NextResponse.json({ error: "Missing required query parameters" }, { status: 400 });
  }

  const query = `${title} ${artist}`.trim();
  let saavnError: string | null = null;
  let saavnStatus = 404;

  if (query) {
    // 1. Prioritize full-length JioSaavn stream
    try {
      const saavnResults = await searchSaavn(query, 20, 1, { throwOnError: true });
      if (saavnResults.length > 0) {
        const track = saavnResults[0];
        if (track.url && !isSignedAudioUrlExpired(track.url)) {
          return NextResponse.json({
            url: track.url,
            source: "saavn",
            isPreview: false,
            duration: Number(track.duration) || 0,
          });
        }
      }
    } catch (e) {
      if (e instanceof SaavnApiError) {
        saavnError = e.message;
        saavnStatus = e.status;
      } else {
        saavnError = "JioSaavn stream resolution failed.";
        saavnStatus = 502;
      }
      console.error("[StreamRoute] Saavn resolution failed:", saavnError);
    }

    // 2. Only return a 30-second Deezer preview when explicitly requested
    if (allowPreview) {
      try {
        const deezerResults = await searchDeezer(query);
        if (deezerResults.length > 0) {
          const track = deezerResults[0];
          if (track.preview) {
            return NextResponse.json({
              url: track.preview,
              source: "deezer",
              isPreview: true,
              duration: 30,
            });
          }
        }
      } catch (e) {
        console.error("[StreamRoute] Deezer resolution failed:", e);
      }
    }
  }

  // Do not silently substitute a 30-second preview for a full-length song
  return NextResponse.json(
    {
      error: saavnError || "Full-length audio stream is unavailable for this track.",
      isPreview: false,
      rateLimited: saavnStatus === 429,
    },
    { status: saavnStatus }
  );
}

import TrackPlayer, {
  AppKilledPlaybackBehavior,
  Capability,
  RepeatMode,
  type AddTrack,
} from 'react-native-track-player';
import { resolveNativeStreamWithDetails } from '@/lib/apiClient';
import { normalizeAudioUrl, type SargamTrack } from '@/types/music';

let setupPromise: Promise<void> | null = null;
let playbackAuthorized = false;

/**
 * Tracks whether an authenticated user is currently permitted to start native playback.
 * Enforced centrally inside playbackController as well as PlayerContext and trackPlayerService.
 */
export function setPlaybackAuthState(isAuthenticated: boolean): void {
  playbackAuthorized = Boolean(isAuthenticated);
}

export function isPlaybackAuthorized(): boolean {
  return playbackAuthorized;
}

/**
 * Stops active native playback and clears the ExoPlayer queue safely.
 * No-ops if TrackPlayer has not been initialized yet.
 */
export async function stopAndClearPlayback(): Promise<void> {
  if (!setupPromise) return;
  try {
    await TrackPlayer.stop();
  } catch { }
  try {
    await TrackPlayer.reset();
  } catch { }
}

/**
 * Initializes the native Android Media3 / ExoPlayer instance exactly once.
 * Configures MediaSession capabilities, lock-screen controls, notification
 * metadata, Bluetooth/headset controls, and background playback behavior.
 */
export async function ensureTrackPlayerReady(): Promise<void> {
  if (setupPromise) return setupPromise;

  setupPromise = (async () => {
    try {
      await TrackPlayer.setupPlayer({
        autoHandleInterruptions: true,
        waitForBuffer: true,
      });
    } catch (err) {
      // If player was already initialized (e.g. fast refresh), continue cleanly
      const msg = err instanceof Error ? err.message : String(err);
      if (!/already been initialized/i.test(msg)) {
        setupPromise = null;
        throw err;
      }
    }

    await TrackPlayer.updateOptions({
      android: {
        appKilledPlaybackBehavior: AppKilledPlaybackBehavior.ContinuePlayback,
      },
      capabilities: [
        Capability.Play,
        Capability.Pause,
        Capability.SkipToNext,
        Capability.SkipToPrevious,
        Capability.SeekTo,
        Capability.Stop,
      ],
      compactCapabilities: [
        Capability.Play,
        Capability.Pause,
        Capability.SkipToNext,
      ],
      notificationCapabilities: [
        Capability.Play,
        Capability.Pause,
        Capability.SkipToNext,
        Capability.SkipToPrevious,
        Capability.SeekTo,
      ],
      progressUpdateEventInterval: 1,
    });

    await TrackPlayer.setRepeatMode(RepeatMode.Off);
  })();

  return setupPromise;
}

const SAAVN_CDN_RE = /saavn|jio\.com|cdnsrv/i;

const MOBILE_USER_AGENT =
  'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';

export function buildStreamHeaders(url: string): Record<string, string> | undefined {
  if (!SAAVN_CDN_RE.test(url)) return undefined;
  return {
    Referer: 'https://www.jiosaavn.com/',
    Origin: 'https://www.jiosaavn.com',
    'User-Agent': MOBILE_USER_AGENT,
  };
}

/**
 * Builds an AddTrack object from an already-resolved direct HTTP(S) audio URL,
 * upgrading http:// to https:// and attaching JioSaavn/Jio CDN headers when needed.
 */
export function buildAddTrackFromUrl(
  track: SargamTrack,
  rawUrl: string,
  meta?: { duration?: number; isPreview?: boolean }
): AddTrack | null {
  const safeUrl = normalizeAudioUrl(rawUrl);
  if (!safeUrl) return null;

  const resolvedDuration =
    meta?.duration && meta.duration > 0
      ? meta.duration
      : track.duration > 0
        ? track.duration
        : undefined;

  return {
    id: track.id,
    url: safeUrl,
    title: track.title,
    artist: meta?.isPreview ? `${track.artist} · 30s preview` : track.artist,
    album: track.album || 'Sargam',
    artwork: track.coverUrl || undefined,
    duration: resolvedDuration,
    headers: buildStreamHeaders(safeUrl),
  };
}

/**
 * Converts a SargamTrack into a native react-native-track-player AddTrack
 * with a verified direct HTTP(S) audio stream URL (NO WebView / NO fake audio).
 */
export async function toNativeAddTrack(
  track: SargamTrack,
  options?: { forceRefresh?: boolean }
): Promise<AddTrack | null> {
  if (!playbackAuthorized) return null;
  const result = await resolveNativeStreamWithDetails(track, options);
  if (!result.url) return null;
  return buildAddTrackFromUrl(track, result.url, {
    duration: result.duration,
    isPreview: result.isPreview,
  });
}

import TrackPlayer, { Event } from 'react-native-track-player';
import auth from '@react-native-firebase/auth';

function isUserSignedIn(): boolean {
  try {
    return Boolean(auth().currentUser);
  } catch {
    return false;
  }
}

async function blockUnauthorizedPlayback(): Promise<void> {
  await TrackPlayer.stop().catch(() => {});
  await TrackPlayer.reset().catch(() => {});
}

/**
 * Headless background playback service registered in index.js.
 * Wires Android MediaSession, lock-screen, notification, Bluetooth,
 * and wired headset controls directly to ExoPlayer.
 * Enforces authenticated playback even when the React UI is unmounted.
 */
export async function playbackService(): Promise<void> {
  TrackPlayer.addEventListener(Event.RemotePlay, () => {
    if (!isUserSignedIn()) {
      void blockUnauthorizedPlayback();
      return;
    }
    void TrackPlayer.play();
  });

  TrackPlayer.addEventListener(Event.RemotePause, () => {
    void TrackPlayer.pause();
  });

  TrackPlayer.addEventListener(Event.RemoteStop, () => {
    void TrackPlayer.stop();
  });

  TrackPlayer.addEventListener(Event.RemoteNext, () => {
    if (!isUserSignedIn()) {
      void blockUnauthorizedPlayback();
      return;
    }
    void TrackPlayer.skipToNext().catch(() => {});
  });

  TrackPlayer.addEventListener(Event.RemotePrevious, () => {
    if (!isUserSignedIn()) {
      void blockUnauthorizedPlayback();
      return;
    }
    void TrackPlayer.skipToPrevious().catch(() => {});
  });

  TrackPlayer.addEventListener(Event.RemoteSeek, ({ position }) => {
    if (!isUserSignedIn()) {
      void blockUnauthorizedPlayback();
      return;
    }
    void TrackPlayer.seekTo(position);
  });

  // Audio focus / phone call / Bluetooth disconnect handling
  TrackPlayer.addEventListener(Event.RemoteDuck, async ({ paused, permanent }) => {
    if (permanent) {
      await TrackPlayer.stop();
    } else if (paused) {
      await TrackPlayer.pause();
    } else {
      if (!isUserSignedIn()) {
        await blockUnauthorizedPlayback();
        return;
      }
      await TrackPlayer.play();
    }
  });
}

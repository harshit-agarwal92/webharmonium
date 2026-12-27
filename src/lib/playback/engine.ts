import { PlaybackProvider, Track } from './types';

export class PlaybackEngine {
  private audioElement: HTMLAudioElement;
  private providers: PlaybackProvider[];
  private currentProvider: PlaybackProvider | null = null;
  private activeTrack: Track | null = null;
  private playRequestId = 0;
  private onStateChangeCallback: ((playing: boolean) => void) | null = null;
  private onEndedCallback: (() => void) | null = null;

  private onErrorCallback: ((message: string) => void) | null = null;

  constructor(audioElement: HTMLAudioElement, providers: PlaybackProvider[]) {
    this.audioElement = audioElement;
    this.providers = providers;

    for (const provider of this.providers) {
      provider.initialize(this.audioElement);
    }
  }

  async play(
    track: Track,
    onStateChange?: (playing: boolean) => void,
    onEnded?: () => void,
    onError?: (message: string) => void
  ): Promise<boolean> {
    this.stopCurrentOnly(); // Stop previous provider without resetting requested track
    const requestId = ++this.playRequestId;
    this.activeTrack = track;
    this.onStateChangeCallback = onStateChange || null;
    this.onEndedCallback = onEnded || null;
    this.onErrorCallback = onError || null;

    console.log(`[PlaybackEngine] Initiating playback for: "${track.name}" by "${track.artist}"`);

    // Reset standard event handlers on the shared audio element
    this.audioElement.onplay = null;
    this.audioElement.onpause = null;
    this.audioElement.onended = null;

    // Route strictly by track source to prevent double playback and silent 30s preview fallbacks:
    // - If source === 'youtube' (or track has videoId with no direct audio URL): use YouTube provider only
    // - Otherwise: try full-length JioSaavn first, then YouTube if available.
    //   Never silently fall back to Deezer's 30-second preview clip for a full song.
    const src = (track.source || '').toLowerCase();
    const isExplicitYouTube = src === 'youtube' || (Boolean(track.videoId) && !track.url);
    const orderedProviders = isExplicitYouTube
      ? this.providers.filter((p) => p.name === 'youtube')
      : [
          ...this.providers.filter((p) => p.name === 'saavn'),
          ...this.providers.filter((p) => p.name === 'youtube'),
        ];

    let lastProviderError: string | null = null;

    for (const provider of orderedProviders) {
      try {
        // Guarantee the OTHER media source is fully stopped before starting this one
        if (provider.name === 'youtube') {
          this.audioElement.pause();
          this.audioElement.onplay = null;
          this.audioElement.onpause = null;
          this.audioElement.onended = null;
        } else {
          for (const other of this.providers) {
            if (other.name === 'youtube') {
              try { other.stop(); } catch {}
            }
          }
        }
        console.log(`[PlaybackEngine] Trying provider: "${provider.name}"`);

        const wrappedStateChange = (playing: boolean) => {
          if (requestId === this.playRequestId && this.currentProvider === provider) {
            this.onStateChangeCallback?.(playing);
          }
        };

        const wrappedEnded = () => {
          if (requestId === this.playRequestId && this.currentProvider === provider) {
            console.log(`[PlaybackEngine] Track ended under provider: "${provider.name}"`);
            this.onStateChangeCallback?.(false);
            this.onEndedCallback?.();
          }
        };

        const wrappedError = (message: string) => {
          if (requestId === this.playRequestId) {
            lastProviderError = message;
            this.onStateChangeCallback?.(false);
            this.onErrorCallback?.(message);
          }
        };

        this.currentProvider = provider;
        const success = await provider.play(track, wrappedStateChange, wrappedEnded, wrappedError);

        if (requestId !== this.playRequestId) return false;

        if (success) {
          console.log(`[PlaybackEngine] Success: Playback started successfully using provider: "${provider.name}"`);
          return true;
        } else {
          console.warn(`[PlaybackEngine] Failed: Provider "${provider.name}" returned false.`);
          try {
            provider.stop();
          } catch {}
          if (this.currentProvider === provider) this.currentProvider = null;
        }
      } catch (err: any) {
        if (requestId !== this.playRequestId) return false;
        try {
          provider.stop();
        } catch {}
        if (this.currentProvider === provider) this.currentProvider = null;
        console.error(`[PlaybackEngine] Failed: Provider "${provider.name}" threw an exception:`, err?.message || err);
      }
    }

    if (requestId !== this.playRequestId) return false;
    console.error(`[PlaybackEngine] All playback providers exhausted for "${track.name}"`);
    this.onStateChangeCallback?.(false);
    this.onErrorCallback?.(
      lastProviderError || `Full-length stream is currently unavailable for "${track.name}". Try again later or skip to the next track.`
    );
    return false;
  }

  pause() {
    console.log(`[PlaybackEngine] Pausing playback on provider: ${this.currentProvider?.name}`);
    if (this.currentProvider) {
      this.currentProvider.pause();
    } else {
      this.audioElement.pause();
    }
    this.onStateChangeCallback?.(false);
  }

  async resume(): Promise<boolean> {
    console.log(`[PlaybackEngine] Resuming playback on provider: ${this.currentProvider?.name}`);
    if (this.currentProvider) {
      const ok = await this.currentProvider.resume();
      if (ok) {
        this.onStateChangeCallback?.(true);
        return true;
      }
    }

    // If provider resume wasn't possible, re-play the active track
    if (this.activeTrack) {
      return this.play(this.activeTrack, this.onStateChangeCallback || undefined, this.onEndedCallback || undefined);
    }

    return false;
  }

  private stopCurrentOnly() {
    const provider = this.currentProvider;
    this.currentProvider = null;
    if (provider) {
      try { provider.stop(); } catch {}
    }
    // Always stop ALL providers and HTML5 audio so two songs can never play simultaneously
    for (const p of this.providers) {
      if (p !== provider) {
        try { p.stop(); } catch {}
      }
    }
    try { this.audioElement.pause(); } catch {}
    this.audioElement.onplay = null;
    this.audioElement.onpause = null;
    this.audioElement.onended = null;
  }

  stop() {
    this.playRequestId += 1;
    this.stopCurrentOnly();
    this.currentProvider = null;
    this.activeTrack = null;
    this.onStateChangeCallback?.(false);
  }

  setVolume(volume: number) {
    if (this.currentProvider) {
      this.currentProvider.setVolume(volume);
    } else {
      this.audioElement.volume = volume;
    }
  }

  seek(time: number) {
    if (this.currentProvider) {
      this.currentProvider.seek(time);
    } else {
      this.audioElement.currentTime = time;
    }
  }

  getAudioElement(): HTMLAudioElement {
    return this.audioElement;
  }

  getCurrentTrack(): Track | null {
    return this.activeTrack;
  }

  getCurrentProviderName(): string | null {
    return this.currentProvider ? this.currentProvider.name : null;
  }

  getCurrentProvider(): PlaybackProvider | null {
    return this.currentProvider;
  }

  cleanup() {
    this.stop();
    for (const provider of this.providers) {
      provider.cleanup();
    }
  }
}

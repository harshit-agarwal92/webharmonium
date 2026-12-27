import { PlaybackProvider, Track } from '../types';

export class SaavnPlaybackProvider implements PlaybackProvider {
  name = 'saavn';
  private audioElement: HTMLAudioElement | null = null;
  private onStateChangeCallback: ((playing: boolean) => void) | null = null;
  private onEndedCallback: (() => void) | null = null;

  private lastError: string | null = null;

  initialize(audioElement: HTMLAudioElement) {
    this.audioElement = audioElement;
  }

  private isExpiredSignedUrl(url: string): boolean {
    try {
      const parsed = new URL(url);
      const expires = parsed.searchParams.get('Expires');
      if (!expires) return false;
      const expiresSec = Number(expires);
      if (!Number.isFinite(expiresSec) || expiresSec <= 0) return false;
      return expiresSec <= Math.floor(Date.now() / 1000) + 30;
    } catch {
      return false;
    }
  }

  async play(
    track: Track,
    onStateChange: (playing: boolean) => void,
    onEnded: () => void,
    onError?: (message: string) => void
  ): Promise<boolean> {
    if (!this.audioElement) {
      console.warn('[SaavnPlaybackProvider] Audio element not initialized.');
      return false;
    }

    this.onStateChangeCallback = onStateChange;
    this.onEndedCallback = onEnded;
    this.lastError = null;

    console.log(`[SaavnPlaybackProvider] Playing track: "${track.name}" by "${track.artist}" (ID: ${track.id})`);

    // 1. Only try direct URL if it is not a Deezer preview and its signed URL has not expired
    if (
      track.url &&
      typeof track.url === 'string' &&
      track.url.startsWith('http') &&
      !/cdns-preview|dzcdn\.net\/.*preview|\/preview\.mp3/i.test(track.url) &&
      !this.isExpiredSignedUrl(track.url)
    ) {
      console.log('[SaavnPlaybackProvider] Attempting direct URL playback...');
      const success = await this.attemptPlayback(track.url);
      if (success) return true;
      console.warn('[SaavnPlaybackProvider] Direct URL playback failed. Resolving fresh URL from JioSaavn...');
    }

    // 2. Resolve fresh URL from JioSaavn streaming resolver API
    const freshUrl = await this.resolveFreshUrl(track);
    if (freshUrl) {
      console.log('[SaavnPlaybackProvider] Fresh URL resolved:', freshUrl);
      const success = await this.attemptPlayback(freshUrl);
      if (success) return true;
    }

    const message = this.lastError || `Full-length JioSaavn stream is unavailable for "${track.name}".`;
    console.warn(`[SaavnPlaybackProvider] Failed to play track: "${track.name}" — ${message}`);
    onError?.(message);
    return false;
  }

  private async resolveFreshUrl(track: Track): Promise<string | null> {
    try {
      const queryTitle = encodeURIComponent(track.name || '');
      const queryArtist = encodeURIComponent(track.artist || '');
      const queryId = encodeURIComponent(track.id || '');
      
      const response = await fetch(`/api/stream/saavn?title=${queryTitle}&artist=${queryArtist}&id=${queryId}`).catch((err) => {
        console.warn('[SaavnPlaybackProvider] Fetch error during stream resolution:', err);
        return null;
      });

      if (!response) {
        this.lastError = 'Could not reach the JioSaavn stream resolver.';
        return null;
      }

      const data = await response.json().catch(() => null);
      if (!response.ok) {
        this.lastError = data?.error || `JioSaavn stream resolver returned HTTP ${response.status}.`;
        console.warn(`[SaavnPlaybackProvider] ${this.lastError}`);
        return null;
      }

      if (data?.isPreview) {
        this.lastError = 'Only a 30-second preview is available for this track.';
        return null;
      }

      return data?.url || null;
    } catch (e) {
      console.warn('[SaavnPlaybackProvider] Error resolving URL from API:', e);
      this.lastError = 'Error resolving full-length JioSaavn stream URL.';
      return null;
    }
  }

  private async attemptPlayback(url: string): Promise<boolean> {
    if (!this.audioElement) return false;

    const isExternal = url.startsWith('http');
    const playerUrl = isExternal ? `/api/proxy-audio?url=${encodeURIComponent(url)}` : url;
    const audio = this.audioElement;

    return new Promise<boolean>((resolve) => {
      let isSettled = false;

      // Clean previous handlers
      audio.onplay = null;
      audio.onpause = null;
      audio.onended = null;
      audio.onerror = null;

      const handlePlaying = () => {
        if (!isSettled) {
          isSettled = true;
          this.onStateChangeCallback?.(true);
          resolve(true);
        }
      };

      const handleFailed = (err?: any) => {
        if (!isSettled) {
          isSettled = true;
          this.onStateChangeCallback?.(false);
          resolve(false);
        }
      };

      // Set up persistent lifecycle handlers
      audio.onplay = () => {
        this.onStateChangeCallback?.(true);
      };
      audio.onpause = () => {
        this.onStateChangeCallback?.(false);
      };
      audio.onended = () => {
        console.log('[SaavnPlaybackProvider] Track ended -> Triggering onEnded autoplay');
        this.onStateChangeCallback?.(false);
        this.onEndedCallback?.();
      };
      audio.onerror = (e) => {
        console.warn('[SaavnPlaybackProvider] HTMLAudioElement error on source:', playerUrl, e);
        handleFailed(e);
      };

      try {
        audio.src = playerUrl;
        audio.load();

        const playPromise = audio.play();
        if (playPromise !== undefined) {
          playPromise
            .then(() => {
              handlePlaying();
            })
            .catch((err) => {
              if (err.name === 'AbortError') {
                console.log('[SaavnPlaybackProvider] Play aborted by user gesture or new selection.');
                handlePlaying();
              } else {
                console.warn('[SaavnPlaybackProvider] Audio play() promise rejected:', err.message);
                handleFailed(err);
              }
            });
        } else {
          handlePlaying();
        }
      } catch (err) {
        console.error('[SaavnPlaybackProvider] Playback initiation exception:', err);
        handleFailed(err);
      }
    });
  }

  pause() {
    if (this.audioElement) {
      this.audioElement.pause();
      this.onStateChangeCallback?.(false);
    }
  }

  async resume(): Promise<boolean> {
    if (this.audioElement && this.audioElement.src) {
      try {
        await this.audioElement.play();
        this.onStateChangeCallback?.(true);
        return true;
      } catch (e: any) {
        if (e?.name !== 'AbortError') {
          console.warn('[SaavnPlaybackProvider] resume error:', e);
        }
        return false;
      }
    }
    return false;
  }

  stop() {
    if (this.audioElement) {
      this.audioElement.pause();
      this.audioElement.currentTime = 0;
      this.audioElement.onplay = null;
      this.audioElement.onpause = null;
      this.audioElement.onended = null;
      this.audioElement.onerror = null;
    }
    this.onStateChangeCallback?.(false);
  }

  setVolume(volume: number) {
    if (this.audioElement) {
      this.audioElement.volume = volume;
    }
  }

  seek(time: number) {
    if (this.audioElement) {
      this.audioElement.currentTime = time;
    }
  }

  cleanup() {
    this.stop();
    this.audioElement = null;
    this.onStateChangeCallback = null;
    this.onEndedCallback = null;
  }
}

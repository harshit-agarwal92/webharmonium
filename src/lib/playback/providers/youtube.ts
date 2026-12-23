import { PlaybackProvider, Track } from '../types';

const YT_CONTAINER_ID = 'sargam-youtube-singleton-container';
const YT_IFRAME_ID = 'sargam-youtube-singleton-frame';

let ytScriptLoadingPromise: Promise<void> | null = null;

function mapYouTubeError(code: number): string {
  switch (code) {
    case 2:
      return 'Invalid YouTube video ID. Try skipping to the next track.';
    case 5:
      return 'This video cannot be played in the embedded player.';
    case 100:
      return 'This YouTube track was removed or is private.';
    case 101:
    case 150:
    case 153:
      return 'Embedding is restricted by the video owner. Skip to play the next track.';
    default:
      return 'YouTube playback failed or required sign-in. Skip to the next track.';
  }
}

function loadYouTubeIframeAPI(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if ((window as any).YT && (window as any).YT.Player) return Promise.resolve();
  if (ytScriptLoadingPromise) return ytScriptLoadingPromise;

  ytScriptLoadingPromise = new Promise<void>((resolve, reject) => {
    const existingTag = document.getElementById('youtube-iframe-api');
    if (!existingTag) {
      const tag = document.createElement('script');
      tag.id = 'youtube-iframe-api';
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      tag.onerror = () => {
        ytScriptLoadingPromise = null;
        reject(new Error('Could not load YouTube IFrame API.'));
      };
      document.head.appendChild(tag);
    }

    const prevCallback = (window as any).onYouTubeIframeAPIReady;
    (window as any).onYouTubeIframeAPIReady = () => {
      if (typeof prevCallback === 'function') prevCallback();
      resolve();
    };

    const start = Date.now();
    const timer = window.setInterval(() => {
      if ((window as any).YT && (window as any).YT.Player) {
        window.clearInterval(timer);
        resolve();
      } else if (Date.now() - start > 10_000) {
        window.clearInterval(timer);
        ytScriptLoadingPromise = null;
        reject(new Error('Timed out loading YouTube player.'));
      }
    }, 150);
  });

  return ytScriptLoadingPromise;
}

/**
 * Strict singleton YouTube IFrame playback provider using youtube-nocookie.com.
 * Prevents iframe recreation, sign-in/oops reload loops, and double playback.
 */
export class YouTubePlaybackProvider implements PlaybackProvider {
  name = 'youtube';
  private player: any = null;
  private isPlayerReady = false;
  private activeVideoId: string | null = null;
  private pendingVideoId: string | null = null;
  private onStateChangeCallback: ((playing: boolean) => void) | null = null;
  private onEndedCallback: (() => void) | null = null;
  private onErrorCallback: ((message: string) => void) | null = null;
  private volume = 0.8;
  private isStopped = false;
  private initPromise: Promise<void> | null = null;
  private erroredVideos = new Set<string>();

  initialize(audioElement: HTMLAudioElement) {
    void audioElement;
  }

  async play(
    track: Track,
    onStateChange: (playing: boolean) => void,
    onEnded: () => void,
    onError?: (message: string) => void
  ): Promise<boolean> {
    this.isStopped = false;
    this.onStateChangeCallback = onStateChange;
    this.onEndedCallback = onEnded;
    this.onErrorCallback = onError || null;

    const videoId = track.videoId?.trim() || (await this.resolveVideoId(track));
    if (!videoId) {
      this.onStateChangeCallback?.(false);
      this.onErrorCallback?.(`No playable YouTube stream found for "${track.name}".`);
      return false;
    }

    // Prevent retrying a video that already failed/blocked in this session (stops reload loops)
    if (this.erroredVideos.has(videoId)) {
      this.onStateChangeCallback?.(false);
      this.onErrorCallback?.('This YouTube track is blocked from embedded playback. Skip to the next track.');
      return false;
    }

    if (this.isStopped) return false;

    try {
      await this.ensureSingletonPlayer(videoId);
    } catch (err) {
      this.onStateChangeCallback?.(false);
      this.onErrorCallback?.(err instanceof Error ? err.message : 'YouTube player failed to initialize.');
      return false;
    }

    if (this.isStopped) return false;

    this.activeVideoId = videoId;

    if (this.player && this.isPlayerReady) {
      try {
        this.player.setVolume(Math.round(this.volume * 100));
        this.player.loadVideoById({ videoId, startSeconds: 0 });
        return true;
      } catch {
        this.onStateChangeCallback?.(false);
        this.onErrorCallback?.('Could not load YouTube track. Skip to the next track.');
        return false;
      }
    }

    // Player is initializing — onReady will play pendingVideoId once
    this.pendingVideoId = videoId;
    return true;
  }

  private async resolveVideoId(track: Track): Promise<string | null> {
    try {
      const res = await fetch(
        `/api/stream/youtube?title=${encodeURIComponent(track.name || '')}&artist=${encodeURIComponent(track.artist || '')}`
      );
      if (!res.ok) return null;
      const data = await res.json().catch(() => null);
      return typeof data?.videoId === 'string' && data.videoId.trim() ? data.videoId.trim() : null;
    } catch {
      return null;
    }
  }

  private ensureSingletonPlayer(initialVideoId: string): Promise<void> {
    if (this.player && this.isPlayerReady) return Promise.resolve();
    if (this.initPromise) {
      this.pendingVideoId = initialVideoId;
      return this.initPromise;
    }

    this.initPromise = (async () => {
      await loadYouTubeIframeAPI();
      if (typeof window === 'undefined') return;

      // Ensure a single hidden DOM container persists across the entire app session
      let container = document.getElementById(YT_CONTAINER_ID);
      if (!container) {
        container = document.createElement('div');
        container.id = YT_CONTAINER_ID;
        container.style.position = 'fixed';
        container.style.bottom = '0';
        container.style.right = '0';
        container.style.width = '1px';
        container.style.height = '1px';
        container.style.opacity = '0.001';
        container.style.pointerEvents = 'none';
        container.style.overflow = 'hidden';
        container.style.zIndex = '-1';
        document.body.appendChild(container);
      }

      if (!document.getElementById(YT_IFRAME_ID)) {
        const frameDiv = document.createElement('div');
        frameDiv.id = YT_IFRAME_ID;
        container.innerHTML = '';
        container.appendChild(frameDiv);
      }

      const origin = window.location.origin;

      await new Promise<void>((resolve) => {
        this.player = new (window as any).YT.Player(YT_IFRAME_ID, {
          host: 'https://www.youtube-nocookie.com',
          height: '1',
          width: '1',
          videoId: initialVideoId,
          playerVars: {
            autoplay: 1,
            controls: 0,
            disablekb: 1,
            enablejsapi: 1,
            fs: 0,
            modestbranding: 1,
            origin,
            playsinline: 1,
            rel: 0,
          },
          events: {
            onReady: (event: any) => {
              this.isPlayerReady = true;
              try {
                event.target.setVolume(Math.round(this.volume * 100));
                if (!this.isStopped) {
                  const target = this.pendingVideoId || initialVideoId;
                  this.pendingVideoId = null;
                  if (target && target !== initialVideoId) {
                    event.target.loadVideoById({ videoId: target, startSeconds: 0 });
                  } else {
                    event.target.playVideo();
                  }
                } else {
                  event.target.stopVideo();
                }
              } catch {}
              resolve();
            },
            onStateChange: (event: any) => {
              if (this.isStopped) return;
              const YTState = (window as any).YT?.PlayerState;
              if (!YTState) return;

              if (event.data === YTState.PLAYING) {
                // Only mark playing once YouTube genuinely reports PLAYING
                this.onStateChangeCallback?.(true);
              } else if (event.data === YTState.PAUSED) {
                this.onStateChangeCallback?.(false);
              } else if (event.data === YTState.ENDED) {
                this.onStateChangeCallback?.(false);
                this.onEndedCallback?.();
              }
            },
            onError: (event: any) => {
              const code = Number(event?.data);
              if (this.activeVideoId) {
                this.erroredVideos.add(this.activeVideoId);
              }
              try {
                event?.target?.stopVideo?.();
              } catch {}
              this.isStopped = true;
              this.onStateChangeCallback?.(false);
              this.onErrorCallback?.(mapYouTubeError(code));
              resolve();
            },
          },
        });
      });
    })();

    return this.initPromise;
  }

  pause() {
    if (this.player && this.isPlayerReady && typeof this.player.pauseVideo === 'function') {
      try {
        this.player.pauseVideo();
      } catch {}
    }
    this.onStateChangeCallback?.(false);
  }

  async resume(): Promise<boolean> {
    if (this.player && this.isPlayerReady && typeof this.player.playVideo === 'function') {
      try {
        this.isStopped = false;
        this.player.playVideo();
        // Do NOT optimistically call onStateChange(true) here — wait for YTState.PLAYING
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }

  stop() {
    this.isStopped = true;
    this.pendingVideoId = null;
    if (this.player && this.isPlayerReady && typeof this.player.stopVideo === 'function') {
      try {
        this.player.stopVideo();
      } catch {}
    }
    this.onStateChangeCallback?.(false);
  }

  setVolume(volume: number) {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.player && this.isPlayerReady && typeof this.player.setVolume === 'function') {
      try {
        this.player.setVolume(Math.round(this.volume * 100));
      } catch {}
    }
  }

  seek(time: number) {
    if (this.player && this.isPlayerReady && typeof this.player.seekTo === 'function') {
      try {
        this.player.seekTo(Math.max(0, time), true);
      } catch {}
    }
  }

  getCurrentTime(): number {
    if (this.player && this.isPlayerReady && typeof this.player.getCurrentTime === 'function') {
      try {
        return Number(this.player.getCurrentTime()) || 0;
      } catch {}
    }
    return 0;
  }

  getDuration(): number {
    if (this.player && this.isPlayerReady && typeof this.player.getDuration === 'function') {
      try {
        return Number(this.player.getDuration()) || 0.1;
      } catch {}
    }
    return 0.1;
  }

  cleanup() {
    this.stop();
    this.onStateChangeCallback = null;
    this.onEndedCallback = null;
    this.onErrorCallback = null;
  }
}

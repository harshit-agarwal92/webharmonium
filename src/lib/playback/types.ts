export interface Track {
  id?: string;
  name: string;
  artist: string;
  url?: string;
  image?: string;
  source?: string;
  videoId?: string;
  duration?: number;
  spotifyUri?: string;
}

export interface PlaybackProvider {
  name: string;
  initialize(audioElement: HTMLAudioElement): void;
  play(
    track: Track,
    onStateChange: (playing: boolean) => void,
    onEnded: () => void,
    onError?: (message: string) => void
  ): Promise<boolean>;
  pause(): void;
  resume(): Promise<boolean>;
  stop(): void;
  setVolume(volume: number): void;
  seek(time: number): void;
  cleanup(): void;
}

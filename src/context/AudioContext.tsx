'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { useAudioEngine } from '@/hooks/useAudioEngine';
import { logRecentlyPlayed, updateListeningDuration } from '@/lib/db';
import { sanitizeCoverUrl } from '@/components/SafeCoverImage';

export interface CanonicalTrack {
  readonly id: string;
  readonly name: string;
  readonly title: string;
  readonly artist: string;
  readonly album: string;
  readonly image: string;
  readonly coverUrl: string;
  readonly url: string;
  readonly audioUrl: string;
  readonly duration: number;
  readonly source: string;
  readonly videoId?: string;
}

/**
 * Single Source of Truth: produces an immutable, normalized track object
 * keyed by a unique stable `id`.
 */
export function normalizeTrack(raw: any): CanonicalTrack | null {
  if (!raw || typeof raw !== 'object') return null;
  const title = String(raw.title || raw.name || 'Unknown Track').trim();
  const artist = String(raw.artist || 'Unknown Artist').trim();
  const audioUrl = String(raw.audioUrl || raw.url || '').trim();
  const coverUrl = sanitizeCoverUrl(raw.coverUrl || raw.image || '');
  const videoId = raw.videoId ? String(raw.videoId).trim() : undefined;
  const source = String(raw.source || (videoId && !audioUrl ? 'youtube' : 'saavn')).trim();
  const id = String(
    raw.id ||
    raw.saavn_id ||
    (videoId ? `yt-${videoId}` : '') ||
    (audioUrl ? `url-${audioUrl}` : `${normalizeUnicodeString(title)}-${normalizeUnicodeString(artist)}`)
  ).trim();
  if (!id) return null;

  return Object.freeze({
    id,
    name: title,
    title,
    artist,
    album: String(raw.album || (source === 'youtube' ? 'YouTube Music' : 'Single')).trim(),
    image: coverUrl,
    coverUrl,
    url: audioUrl,
    audioUrl,
    duration: Number(raw.duration || raw.duration_seconds || 0) || 0,
    source,
    ...(videoId ? { videoId } : {}),
  });
}

function dedupeTrackList(list: any[]): CanonicalTrack[] {
  const seen = new Set<string>();
  const out: CanonicalTrack[] = [];
  for (const item of list) {
    const t = normalizeTrack(item);
    if (!t || seen.has(t.id)) continue;
    seen.add(t.id);
    out.push(t);
  }
  return out;
}
import { normalizeUnicodeString } from '@/lib/providers/merge';

interface CustomPlaylist {
  id: string;
  name: string;
  songs: any[];
}

interface AudioContextType {
  isLoaded: boolean;
  isReady: boolean;
  initAudio: () => Promise<void>;
  playNote: (note: string, velocity?: number, time?: number) => void;
  stopNote: (note: string, time?: number) => void;
  setAudioParam: (param: string, val: number | boolean | string) => void;
  activeNotes: string[];
  octaveOffset: number;
  sustain: boolean;
  playBackgroundTrack: (url: string | any, name?: string, artist?: string, onStateChange?: (playing: boolean) => void) => Promise<void>;
  pauseBackgroundTrack: () => void;
  resumeBackgroundTrack: () => Promise<boolean>;
  stopBackgroundTrack: () => void;
  togglePlay: () => Promise<void>;
  getBgAudio: () => HTMLAudioElement | null;
  playBeat: (url: string) => Promise<void>;
  stopBeat: () => void;
  currentTrack: any;
  setCurrentTrack: (track: any) => void;
  currentIndex: number;
  setCurrentIndex: (index: number) => void;
  playSong: (song: any, newQueue?: any[]) => void;
  isBGActive: boolean;
  setIsBGActive: (active: boolean) => void;
  isMuted: boolean;
  setIsMuted: (muted: boolean) => void;
  volume: number;
  recentlyPlayed: any[];
  addToRecentlyPlayed: (track: any) => void;
  queue: any[];
  setQueue: (queue: any[]) => void;
  playNext: () => void;
  playPrevious: () => void;
  isPlayerExpanded: boolean;
  setIsPlayerExpanded: (expanded: boolean) => void;

  // PRD v2.0 NEW FEATURES
  isShuffle: boolean;
  toggleShuffle: () => void;
  repeatMode: 'off' | 'all' | 'one';
  cycleRepeatMode: () => void;
  likedSongs: any[];
  toggleLikedSong: (song: any) => void;
  isLiked: (song: any) => boolean;
  customPlaylists: CustomPlaylist[];
  createPlaylist: (name: string) => void;
  addToPlaylist: (playlistId: string, song: any) => void;
  removeFromPlaylist: (playlistId: string, songId: string) => void;
  sleepTimer: number | null;
  setSleepTimer: (minutes: number | null) => void;
  playbackError: string | null;
  clearPlaybackError: () => void;
}

const AudioContext = createContext<AudioContextType | undefined>(undefined);

// Helper to compare two songs with Hindi Unicode support
function areSongsEqual(a: any, b: any): boolean {
  if (!a || !b) return false;
  if (a.id && b.id && String(a.id) === String(b.id)) return true;
  if (a.url && b.url && a.url.startsWith('http') && a.url === b.url) return true;

  const nameA = normalizeUnicodeString(a.name || '');
  const nameB = normalizeUnicodeString(b.name || '');
  if (nameA && nameB && nameA === nameB) {
    const artistA = normalizeUnicodeString(a.artist || '');
    const artistB = normalizeUnicodeString(b.artist || '');
    if (!artistA || !artistB || artistA === artistB) return true;
  }

  return false;
}

export function AudioProvider({ children }: { children: React.ReactNode }) {
  const engine = useAudioEngine();
  const [currentTrack, setCurrentTrack] = useState<any>(null);
  const [currentIndex, setCurrentIndex] = useState<number>(-1);
  const [isBGActive, setIsBGActive] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(0.8);
  const [recentlyPlayed, setRecentlyPlayed] = useState<any[]>([]);
  const [queue, setQueue] = useState<any[]>([]);
  const [isPlayerExpanded, setIsPlayerExpanded] = useState(false);

  // PRD v2.0 States
  const [isShuffle, setIsShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<'off' | 'all' | 'one'>('all');
  const [likedSongs, setLikedSongs] = useState<any[]>([]);
  const [customPlaylists, setCustomPlaylists] = useState<CustomPlaylist[]>([]);
  const [sleepTimer, setSleepTimerState] = useState<number | null>(null);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const clearPlaybackError = React.useCallback(() => setPlaybackError(null), []);

  // Refs to track real playback duration for Supabase listening_history (log after 10+ seconds)
  const playSessionRef = React.useRef<{
    trackId: string;
    track: any;
    seconds: number;
    logged: boolean;
    historyId: string | null;
    lastSyncedSeconds: number;
  } | null>(null);
  const queueRef = React.useRef(queue);
  const currentTrackRef = React.useRef(currentTrack);
  const currentIndexRef = React.useRef(currentIndex);
  const isShuffleRef = React.useRef(isShuffle);
  const repeatModeRef = React.useRef(repeatMode);
  const playNextRef = React.useRef<() => void>(() => {});

  React.useEffect(() => {
    queueRef.current = queue;
  }, [queue]);

  React.useEffect(() => {
    currentTrackRef.current = currentTrack;
  }, [currentTrack]);

  React.useEffect(() => {
    currentIndexRef.current = currentIndex;
  }, [currentIndex]);

  React.useEffect(() => {
    isShuffleRef.current = isShuffle;
  }, [isShuffle]);

  React.useEffect(() => {
    repeatModeRef.current = repeatMode;
  }, [repeatMode]);

  // Load Recently Played, Liked Songs & Custom Playlists from localStorage on mount
  useEffect(() => {
    try {
      const savedRecent = localStorage.getItem('sargam_recently_played') || localStorage.getItem('masti_recently_played');
      if (savedRecent) {
        const parsed = JSON.parse(savedRecent);
        if (Array.isArray(parsed)) setRecentlyPlayed(parsed);
      }
    } catch {}

    try {
      const savedLikes = localStorage.getItem('sargam_liked_songs') || localStorage.getItem('masti_liked_songs');
      if (savedLikes) {
        const parsed = JSON.parse(savedLikes);
        if (Array.isArray(parsed)) setLikedSongs(parsed);
      }
    } catch {}

    try {
      const savedPlaylists = localStorage.getItem('sargam_custom_playlists') || localStorage.getItem('masti_custom_playlists');
      if (savedPlaylists) {
        const parsed = JSON.parse(savedPlaylists);
        if (Array.isArray(parsed)) setCustomPlaylists(parsed);
      }
    } catch {}
  }, []);

  // Sleep Timer countdown
  useEffect(() => {
    if (sleepTimer === null || sleepTimer <= 0) return;
    const interval = setInterval(() => {
      setSleepTimerState(prev => {
        if (prev === null || prev <= 1) {
          engine.pauseBackgroundTrack();
          setIsBGActive(false);
          return null;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [sleepTimer, engine]);

  const setSleepTimer = React.useCallback((minutes: number | null) => {
    if (minutes === null) {
      setSleepTimerState(null);
    } else {
      setSleepTimerState(minutes * 60);
    }
  }, []);

  const toggleShuffle = React.useCallback(() => {
    setIsShuffle(prev => !prev);
  }, []);

  const cycleRepeatMode = React.useCallback(() => {
    setRepeatMode(prev => {
      if (prev === 'off') return 'all';
      if (prev === 'all') return 'one';
      return 'off';
    });
  }, []);

  const toggleLikedSong = React.useCallback((song: any) => {
    if (!song) return;
    setLikedSongs(prev => {
      const exists = prev.some(s => areSongsEqual(s, song));
      let updated;
      if (exists) {
        updated = prev.filter(s => !areSongsEqual(s, song));
      } else {
        updated = [song, ...prev];
      }
      try {
        localStorage.setItem('sargam_liked_songs', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  }, []);

  const isLiked = React.useCallback((song: any) => {
    if (!song) return false;
    return likedSongs.some(s => areSongsEqual(s, song));
  }, [likedSongs]);

  const createPlaylist = React.useCallback((name: string) => {
    if (!name.trim()) return;
    const newPl: CustomPlaylist = {
      id: `playlist-${Date.now()}`,
      name: name.trim(),
      songs: []
    };
    setCustomPlaylists(prev => {
      const updated = [...prev, newPl];
      try {
        localStorage.setItem('sargam_custom_playlists', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  }, []);

  const addToPlaylist = React.useCallback((playlistId: string, song: any) => {
    if (!song) return;
    setCustomPlaylists(prev => {
      const updated = prev.map(pl => {
        if (pl.id === playlistId) {
          const exists = pl.songs.some(s => areSongsEqual(s, song));
          if (!exists) {
            return { ...pl, songs: [...pl.songs, song] };
          }
        }
        return pl;
      });
      try {
        localStorage.setItem('sargam_custom_playlists', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  }, []);

  const removeFromPlaylist = React.useCallback((playlistId: string, songId: string) => {
    setCustomPlaylists(prev => {
      const updated = prev.map(pl => {
        if (pl.id === playlistId) {
          return { ...pl, songs: pl.songs.filter(s => s.id !== songId) };
        }
        return pl;
      });
      try {
        localStorage.setItem('sargam_custom_playlists', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  }, []);

  // Persistent Recently Played with Hindi Unicode preservation
  const addToRecentlyPlayed = React.useCallback((track: any) => {
    if (!track) return;
    setRecentlyPlayed(prev => {
      const filtered = prev.filter(t => !areSongsEqual(t, track));
      const updated = [track, ...filtered].slice(0, 30);
      try {
        localStorage.setItem('sargam_recently_played', JSON.stringify(updated));
      } catch (err) {
        console.warn('[AudioContext] Could not save recently played locally:', err);
      }
      return updated;
    });
  }, []);

  const playNext = React.useCallback(() => {
    const activeQueue = queueRef.current;
    if (activeQueue.length === 0) return;

    const isShuf = isShuffleRef.current;

    setCurrentIndex(prevIdx => {
      if (isShuf && activeQueue.length > 1) {
        let randIdx = Math.floor(Math.random() * activeQueue.length);
        if (randIdx === prevIdx) randIdx = (randIdx + 1) % activeQueue.length;
        return randIdx;
      }

      if (repeatModeRef.current === 'off') {
        if (prevIdx < activeQueue.length - 1) {
          return prevIdx + 1;
        }
        return prevIdx;
      }

      // Default repeat 'all'
      return prevIdx < 0 ? 0 : (prevIdx + 1) % activeQueue.length;
    });
  }, []);

  const playPrevious = React.useCallback(() => {
    const activeQueue = queueRef.current;
    if (activeQueue.length === 0) return;

    setCurrentIndex(prevIdx => {
      const prevIdxCalc = prevIdx <= 0 ? activeQueue.length - 1 : (prevIdx - 1) % activeQueue.length;
      return prevIdxCalc;
    });
  }, []);

  React.useEffect(() => {
    playNextRef.current = playNext;
  }, [playNext]);

  const enginePlayBgTrackRef = React.useRef(engine.playBackgroundTrack);
  React.useEffect(() => {
    enginePlayBgTrackRef.current = engine.playBackgroundTrack;
  }, [engine.playBackgroundTrack]);

  const handleTrackEndedRef = React.useRef<() => void>(() => {});
  const handleTrackEnded = React.useCallback(() => {
    if (repeatModeRef.current === 'one') {
      const targetTrack = queueRef.current[currentIndexRef.current];
      if (targetTrack) {
        enginePlayBgTrackRef.current(
          targetTrack.url || targetTrack,
          targetTrack.name,
          targetTrack.artist,
          setIsBGActive,
          () => handleTrackEndedRef.current()
        );
      }
      return;
    }
    playNextRef.current();
  }, []);

  React.useEffect(() => {
    handleTrackEndedRef.current = handleTrackEnded;
  }, [handleTrackEnded]);

  // Automatic playback tracking: logs to Supabase `listening_history` after 10+ seconds of real playback,
  // and keeps duration_seconds synced every 15 seconds / on pause / track switch.
  React.useEffect(() => {
    if (!currentTrack) return;
    const trackId = String(currentTrack.id || currentTrack.url || currentTrack.name || '');
    if (!trackId) return;

    // Flush previous session if switching tracks
    const prev = playSessionRef.current;
    if (prev && prev.trackId !== trackId && prev.logged && prev.historyId && prev.seconds > prev.lastSyncedSeconds) {
      void updateListeningDuration(prev.historyId, prev.seconds);
      playSessionRef.current = null;
    }

    if (!playSessionRef.current || playSessionRef.current.trackId !== trackId) {
      playSessionRef.current = {
        trackId,
        track: currentTrack,
        seconds: 0,
        logged: false,
        historyId: null,
        lastSyncedSeconds: 0,
      };
    }

    if (!isBGActive) {
      // Flush accrued duration on pause
      const cur = playSessionRef.current;
      if (cur && cur.logged && cur.historyId && cur.seconds > cur.lastSyncedSeconds) {
        cur.lastSyncedSeconds = cur.seconds;
        void updateListeningDuration(cur.historyId, cur.seconds);
      }
      return;
    }

    const interval = setInterval(() => {
      const session = playSessionRef.current;
      if (!session) return;
      session.seconds += 1;

      if (!session.logged && session.seconds >= 10) {
        session.logged = true;
        session.lastSyncedSeconds = session.seconds;
        addToRecentlyPlayed(session.track);
        void logRecentlyPlayed('', session.track, session.seconds).then((res) => {
          if (res?.success && res.data?.historyId && playSessionRef.current === session) {
            session.historyId = res.data.historyId;
          }
        });
      } else if (session.logged && session.historyId && session.seconds - session.lastSyncedSeconds >= 15) {
        session.lastSyncedSeconds = session.seconds;
        void updateListeningDuration(session.historyId, session.seconds);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [isBGActive, currentTrack, addToRecentlyPlayed]);

  // Single-source-of-truth ref guarding against stale callbacks or queue re-renders
  const activeTrackIdRef = React.useRef<string | null>(null);

  // Effect to load and play audio source strictly when the target track ID changes
  React.useEffect(() => {
    if (currentIndex < 0 || queue.length === 0 || currentIndex >= queue.length) return;
    const targetTrack = normalizeTrack(queue[currentIndex]);
    if (!targetTrack) return;

    // Never restart or overwrite metadata if the exact same track ID is already loaded
    if (activeTrackIdRef.current === targetTrack.id) return;
    activeTrackIdRef.current = targetTrack.id;

    // Reset playing badge & error immediately until new audio reports playing
    setIsBGActive(false);
    setPlaybackError(null);
    setCurrentTrack(targetTrack);

    const expectedId = targetTrack.id;
    enginePlayBgTrackRef.current(
      targetTrack,
      targetTrack.title,
      targetTrack.artist,
      (playing) => {
        // Ignore stale audio events from a previously switched track
        if (activeTrackIdRef.current !== expectedId) return;
        setIsBGActive(playing);
        if (playing) setPlaybackError(null);
      },
      () => {
        if (activeTrackIdRef.current !== expectedId) return;
        handleTrackEnded();
      },
      (errMessage) => {
        if (activeTrackIdRef.current !== expectedId) return;
        setIsBGActive(false);
        setPlaybackError(errMessage);
      }
    );
  }, [currentIndex, queue, handleTrackEnded]);

  // Play / Pause toggle that preserves playback position
  const togglePlay = React.useCallback(async () => {
    if (isBGActive) {
      engine.pauseBackgroundTrack();
      setIsBGActive(false);
    } else {
      if (currentTrack) {
        const resumed = await engine.resumeBackgroundTrack();
        if (resumed) {
          setIsBGActive(true);
        } else {
          // If resume was not possible, trigger full play
          engine.playBackgroundTrack(
            currentTrack.url || currentTrack,
            currentTrack.name,
            currentTrack.artist,
            setIsBGActive,
            handleTrackEnded
          );
        }
      }
    }
  }, [isBGActive, currentTrack, engine, handleTrackEnded]);

  // Global Keyboard Shortcuts (Space = Play/Pause, ArrowRight = Next, ArrowLeft = Prev)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeTag = (document.activeElement?.tagName || '').toUpperCase();
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(activeTag)) return;

      if (e.code === 'Space') {
        e.preventDefault();
        void togglePlay();
      } else if (e.code === 'ArrowRight') {
        playNext();
      } else if (e.code === 'ArrowLeft') {
        playPrevious();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [togglePlay, playNext, playPrevious]);

  // Plays a song using its immutable canonical track object keyed by unique ID
  const playSong = React.useCallback((song: any, newQueue?: any[]) => {
    const canonical = normalizeTrack(song);
    if (!canonical) return;

    const rawQueue = newQueue && Array.isArray(newQueue) && newQueue.length > 0
      ? newQueue
      : queueRef.current;

    let targetQueue = dedupeTrackList(rawQueue);
    if (targetQueue.length === 0) {
      targetQueue = [canonical];
    }

    let foundIndex = targetQueue.findIndex((t) => t.id === canonical.id);
    if (foundIndex === -1) {
      targetQueue = [...targetQueue, canonical];
      foundIndex = targetQueue.length - 1;
    }

    // If user clicks the currently active track, keep playing cleanly without restarting
    if (activeTrackIdRef.current === canonical.id) {
      setQueue(targetQueue);
      setCurrentIndex(foundIndex);
      return;
    }

    setQueue(targetQueue);
    setCurrentTrack(targetQueue[foundIndex]);
    setCurrentIndex(foundIndex);
  }, []);

  useEffect(() => {
    engine.setAudioParam('volume', isMuted ? 0 : volume);
  }, [isMuted, volume, engine.isLoaded]);

  const playBackgroundTrack = React.useCallback(async (urlOrTrack: any, songName?: string, artist?: string, onStateChange?: (playing: boolean) => void) => {
    const stateHandler = typeof songName === 'function' ? (songName as any) : (onStateChange || setIsBGActive);

    if (typeof urlOrTrack === 'object' && urlOrTrack !== null) {
      playSong(urlOrTrack);
      return;
    }

    return engine.playBackgroundTrack(urlOrTrack, songName, artist, stateHandler, () => {
      handleTrackEndedRef.current();
    });
  }, [engine, playSong]);

  const setAudioParam = React.useCallback((param: string, val: any) => {
    if (param === 'volume') {
      const v = Number(val);
      setVolume(v);
      if (v > 0) setIsMuted(false);
    }
    engine.setAudioParam(param, val);
  }, [engine]);

  const value = React.useMemo(() => ({
    ...engine,
    playBackgroundTrack,
    pauseBackgroundTrack: engine.pauseBackgroundTrack,
    resumeBackgroundTrack: engine.resumeBackgroundTrack,
    stopBackgroundTrack: engine.stopBackgroundTrack,
    togglePlay,
    setAudioParam,
    currentTrack,
    setCurrentTrack,
    currentIndex,
    setCurrentIndex,
    playSong,
    isBGActive,
    setIsBGActive,
    isMuted,
    setIsMuted,
    volume,
    recentlyPlayed,
    addToRecentlyPlayed,
    queue,
    setQueue,
    playNext,
    playPrevious,
    isPlayerExpanded,
    setIsPlayerExpanded,

    // PRD v2.0 NEW FEATURES
    isShuffle,
    toggleShuffle,
    repeatMode,
    cycleRepeatMode,
    likedSongs,
    toggleLikedSong,
    isLiked,
    customPlaylists,
    createPlaylist,
    addToPlaylist,
    removeFromPlaylist,
    sleepTimer,
    setSleepTimer,
    playbackError,
    clearPlaybackError
  }), [
    engine,
    playBackgroundTrack,
    togglePlay,
    setAudioParam,
    currentTrack,
    currentIndex,
    playSong,
    isBGActive,
    isMuted,
    volume,
    recentlyPlayed,
    addToRecentlyPlayed,
    queue,
    playNext,
    playPrevious,
    isPlayerExpanded,
    isShuffle,
    toggleShuffle,
    repeatMode,
    cycleRepeatMode,
    likedSongs,
    toggleLikedSong,
    isLiked,
    customPlaylists,
    createPlaylist,
    addToPlaylist,
    removeFromPlaylist,
    sleepTimer,
    setSleepTimer,
    playbackError,
    clearPlaybackError
  ]);

  return (
    <AudioContext.Provider value={value}>
      {children}
    </AudioContext.Provider>
  );
}

export function useAudio() {
  const context = useContext(AudioContext);
  if (context === undefined) {
    throw new Error('useAudio must be used within an AudioProvider');
  }
  return context;
}

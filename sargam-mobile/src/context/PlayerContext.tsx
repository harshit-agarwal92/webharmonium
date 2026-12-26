import React, { createContext, useContext, useState, useRef, useCallback, useEffect } from 'react';
import TrackPlayer, {
  Event,
  RepeatMode,
  State,
  usePlaybackState,
  useTrackPlayerEvents,
  type AddTrack,
} from 'react-native-track-player';
import {
  buildAddTrackFromUrl,
  ensureTrackPlayerReady,
  setPlaybackAuthState,
  stopAndClearPlayback,
  toNativeAddTrack,
} from '@/audio/playbackController';
import { AuthPromptModal } from '@/components/AuthPromptModal';
import { buildSmartQueue } from '@/lib/recommendations';
import { logPlayToBackend, resolveNativeStreamWithDetails } from '@/lib/apiClient';
import { useAuth } from '@/context/AuthContext';
import type { SargamTrack } from '@/types/music';

export type RepeatModeOption = 'off' | 'queue' | 'track';
export type SleepTimerOption = 'off' | '15' | '30' | '60' | 'end-of-track';

const REPEAT_CYCLE: RepeatModeOption[] = ['off', 'queue', 'track'];

function toNativeRepeatMode(mode: RepeatModeOption): RepeatMode {
  if (mode === 'track') return RepeatMode.Track;
  if (mode === 'queue') return RepeatMode.Queue;
  return RepeatMode.Off;
}

function shuffleTracks(items: SargamTrack[]): SargamTrack[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

interface PlayerContextValue {
  currentTrack: SargamTrack | null;
  queue: SargamTrack[];
  isPlaying: boolean;
  isBuffering: boolean;
  playbackError: string | null;
  isShuffle: boolean;
  repeatMode: RepeatModeOption;
  sleepTimer: SleepTimerOption;
  sleepTimerRemainingSec: number | null;
  playTrack: (track: SargamTrack, candidatePool?: SargamTrack[]) => Promise<void>;
  togglePlayPause: () => Promise<void>;
  skipNext: () => Promise<void>;
  skipPrevious: () => Promise<void>;
  seekTo: (seconds: number) => Promise<void>;
  toggleShuffle: () => Promise<void>;
  cycleRepeatMode: () => Promise<void>;
  setSleepTimerOption: (option: SleepTimerOption) => void;
  removeFromQueue: (trackId: string) => Promise<void>;
  moveQueueItem: (trackId: string, direction: 'up' | 'down') => Promise<void>;
  clearUpcomingQueue: () => Promise<void>;
  playNext: (track: SargamTrack) => Promise<void>;
  clearError: () => void;
}

const PlayerContext = createContext<PlayerContextValue | undefined>(undefined);

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const { user, loading: authLoading, error: authError, signInWithGoogle, getIdToken } = useAuth();
  const playbackState = usePlaybackState();

  const [currentTrack, setCurrentTrack] = useState<SargamTrack | null>(null);
  const [queue, setQueue] = useState<SargamTrack[]>([]);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [authPromptVisible, setAuthPromptVisible] = useState(false);
  const [authPromptTrackTitle, setAuthPromptTrackTitle] = useState<string | null>(null);
  const [isShuffle, setIsShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatModeOption>('off');
  const [sleepTimer, setSleepTimer] = useState<SleepTimerOption>('off');
  const [sleepTimerRemainingSec, setSleepTimerRemainingSec] = useState<number | null>(null);

  const playedHistoryRef = useRef<Set<string>>(new Set());
  const trackByIdRef = useRef<Map<string, SargamTrack>>(new Map());
  const nativeTrackByIdRef = useRef<Map<string, AddTrack>>(new Map());
  const originalUpcomingOrderRef = useRef<SargamTrack[]>([]);
  const loggedTrackIdRef = useRef<string | null>(null);
  const currentTrackRef = useRef<SargamTrack | null>(null);
  const queueRef = useRef<SargamTrack[]>([]);
  const retriedTrackIdsRef = useRef<Set<string>>(new Set());
  const retryInFlightRef = useRef<Set<string>>(new Set());
  const isAuthorizedRef = useRef<boolean>(false);
  const pendingPlayRef = useRef<{ track: SargamTrack; candidatePool: SargamTrack[] } | null>(null);
  const isShuffleRef = useRef<boolean>(false);
  const repeatModeRef = useRef<RepeatModeOption>('off');
  const sleepTimerRef = useRef<SleepTimerOption>('off');
  const sleepEndTrackIdRef = useRef<string | null>(null);
  const sleepIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const sleepDeadlineRef = useRef<number | null>(null);
  const queueVersionRef = useRef<number>(0);

  const isAuthorized = !authLoading && Boolean(user);
  const stateValue = playbackState.state;
  const isPlaying = stateValue === State.Playing;
  const isBuffering = stateValue === State.Buffering || stateValue === State.Loading;

  useEffect(() => {
    isAuthorizedRef.current = isAuthorized;
    setPlaybackAuthState(isAuthorized);
  }, [isAuthorized]);

  useEffect(() => {
    isShuffleRef.current = isShuffle;
  }, [isShuffle]);

  useEffect(() => {
    repeatModeRef.current = repeatMode;
  }, [repeatMode]);

  useEffect(() => {
    sleepTimerRef.current = sleepTimer;
  }, [sleepTimer]);

  const cancelSleepTimer = useCallback(() => {
    if (sleepIntervalRef.current) {
      clearInterval(sleepIntervalRef.current);
      sleepIntervalRef.current = null;
    }
    sleepDeadlineRef.current = null;
    sleepEndTrackIdRef.current = null;
    sleepTimerRef.current = 'off';
    setSleepTimer('off');
    setSleepTimerRemainingSec(null);
  }, []);

  // Ensure sleep timer is cleaned up if provider unmounts
  useEffect(() => {
    return () => {
      if (sleepIntervalRef.current) {
        clearInterval(sleepIntervalRef.current);
        sleepIntervalRef.current = null;
      }
    };
  }, []);

  const syncNativeUpcomingQueue = useCallback(async (upcoming: SargamTrack[]) => {
    try {
      await ensureTrackPlayerReady();
      const nativeQueue = await TrackPlayer.getQueue();
      const activeIdx = await TrackPlayer.getActiveTrackIndex();

      // Cache any already-loaded native AddTrack items by ID
      for (const nt of nativeQueue) {
        if (nt?.id) {
          nativeTrackByIdRef.current.set(String(nt.id), nt);
        }
      }

      if (activeIdx === undefined || activeIdx < 0) {
        return;
      }

      // Remove tracks after active index without interrupting current playback
      await TrackPlayer.removeUpcomingTracks().catch(() => {});

      // Also remove tracks strictly before active index so current stays at index 0
      if (activeIdx > 0) {
        const beforeIndices = Array.from({ length: activeIdx }, (_, i) => i);
        await TrackPlayer.remove(beforeIndices).catch(() => {});
      }

      // Append resolved native tracks in exact new order
      const orderedAddTracks: AddTrack[] = [];
      for (const item of upcoming) {
        const cached = nativeTrackByIdRef.current.get(item.id);
        if (cached) {
          orderedAddTracks.push(cached);
        }
      }
      if (orderedAddTracks.length > 0 && isAuthorizedRef.current) {
        await TrackPlayer.add(orderedAddTracks).catch(() => {});
      }
    } catch {
      // Non-fatal: React queue remains authoritative and will resolve lazily
    }
  }, []);

  const resetPlayerState = useCallback(async () => {
    queueVersionRef.current += 1;
    cancelSleepTimer();
    await stopAndClearPlayback();
    currentTrackRef.current = null;
    queueRef.current = [];
    originalUpcomingOrderRef.current = [];
    nativeTrackByIdRef.current.clear();
    loggedTrackIdRef.current = null;
    trackByIdRef.current.clear();
    retriedTrackIdsRef.current.clear();
    retryInFlightRef.current.clear();
    setCurrentTrack(null);
    setQueue([]);
    setPlaybackError(null);
  }, [cancelSleepTimer]);

  // Stop playback & clear active queue whenever user logs out or is unauthenticated
  useEffect(() => {
    if (!authLoading && !user) {
      void resetPlayerState();
    }
  }, [authLoading, user, resetPlayerState]);

  const promptForLogin = useCallback((trackTitle?: string | null) => {
    setAuthPromptTrackTitle(trackTitle ?? null);
    setAuthPromptVisible(true);
  }, []);

  const dismissAuthPrompt = useCallback(() => {
    setAuthPromptVisible(false);
    pendingPlayRef.current = null;
  }, []);

  useEffect(() => {
    currentTrackRef.current = currentTrack;
  }, [currentTrack]);

  useEffect(() => {
    queueRef.current = queue;
  }, [queue]);

  // Keep currentTrack synced with native MediaSession / queue transitions
  useTrackPlayerEvents(
    [Event.PlaybackActiveTrackChanged, Event.PlaybackQueueEnded, Event.PlaybackError],
    async (event) => {
      if (event.type === Event.PlaybackQueueEnded) {
        if (sleepTimerRef.current === 'end-of-track') {
          cancelSleepTimer();
          await TrackPlayer.pause().catch(() => {});
        }
        return;
      }

      if (event.type === Event.PlaybackActiveTrackChanged && event.track?.id) {
        if (!isAuthorizedRef.current) {
          await stopAndClearPlayback();
          return;
        }
        const nextId = String(event.track.id);

        // Sleep timer: pause safely when the armed track finishes and advances
        if (
          sleepTimerRef.current === 'end-of-track' &&
          sleepEndTrackIdRef.current &&
          nextId !== sleepEndTrackIdRef.current
        ) {
          cancelSleepTimer();
          await TrackPlayer.pause().catch(() => {});
        }

        const matched = trackByIdRef.current.get(nextId);
        if (matched) {
          currentTrackRef.current = matched;
          setCurrentTrack(matched);
          playedHistoryRef.current.add(matched.id);
          setPlaybackError(null);
        }
      }

    if (event.type === Event.PlaybackError) {
      if (!isAuthorizedRef.current) {
        return;
      }
      const failingTrack = currentTrackRef.current;
      const baseError = event.message || 'Playback failed for this track.';

      if (!failingTrack) {
        setPlaybackError(baseError);
        return;
      }

      // Guard against retry loops and duplicate concurrent retries
      if (
        retryInFlightRef.current.has(failingTrack.id) ||
        retriedTrackIdsRef.current.has(failingTrack.id)
      ) {
        if (!retryInFlightRef.current.has(failingTrack.id)) {
          setPlaybackError(
            `Unable to play "${failingTrack.title}" after retrying JioSaavn and Deezer (${baseError}).`
          );
        }
        return;
      }

      retriedTrackIdsRef.current.add(failingTrack.id);
      retryInFlightRef.current.add(failingTrack.id);

      try {
        const refreshed = await resolveNativeStreamWithDetails(failingTrack, {
          forceRefresh: true,
        });
        const retryAddTrack = refreshed.url
          ? buildAddTrackFromUrl(failingTrack, refreshed.url, {
              duration: refreshed.duration,
              isPreview: refreshed.isPreview,
            })
          : null;

        if (!retryAddTrack) {
          setPlaybackError(
            `Unable to play "${failingTrack.title}". Both JioSaavn and Deezer failed (${refreshed.error || baseError}).`
          );
          return;
        }

        // Only replace playback if the user hasn't switched to another track while retrying
        if (currentTrackRef.current?.id !== failingTrack.id) {
          return;
        }

        const updatedTrack: SargamTrack = Object.freeze({
          ...failingTrack,
          duration:
            refreshed.duration && refreshed.duration > 0
              ? refreshed.duration
              : failingTrack.duration,
          isPreview: Boolean(refreshed.isPreview),
        });
        trackByIdRef.current.set(updatedTrack.id, updatedTrack);
        currentTrackRef.current = updatedTrack;
        setCurrentTrack(updatedTrack);
        setPlaybackError(null);
        await TrackPlayer.reset();
        await TrackPlayer.add([retryAddTrack]);
        await TrackPlayer.play();

        // Re-append remaining upcoming tracks so queue navigation stays intact
        const remainingQueue = queueRef.current.filter((t) => t.id !== failingTrack.id);
        const retryQueueVersion = ++queueVersionRef.current;
        if (remainingQueue.length > 0) {
          void (async () => {
            const resolved: AddTrack[] = [];
            for (const cand of remainingQueue.slice(0, 8)) {
              if (!isAuthorizedRef.current || queueVersionRef.current !== retryQueueVersion) return;
              const cached = nativeTrackByIdRef.current.get(cand.id);
              const nativeItem = cached ?? (await toNativeAddTrack(cand));
              if (nativeItem) {
                nativeTrackByIdRef.current.set(cand.id, nativeItem);
                resolved.push(nativeItem);
              }
            }
            if (
              resolved.length > 0 &&
              isAuthorizedRef.current &&
              queueVersionRef.current === retryQueueVersion &&
              currentTrackRef.current?.id === failingTrack.id
            ) {
              await TrackPlayer.add(resolved).catch(() => { });
            }
          })();
        }
      } catch (err) {
        setPlaybackError(
          `Unable to play "${failingTrack.title}": ${err instanceof Error ? err.message : baseError}`
        );
      } finally {
        retryInFlightRef.current.delete(failingTrack.id);
      }
    }
  });

  // Log play to existing Supabase backend once a track plays for 10+ seconds
  useEffect(() => {
    if (!isPlaying || !currentTrack || loggedTrackIdRef.current === currentTrack.id) return;

    const track = currentTrack;
    const timer = setTimeout(async () => {
      loggedTrackIdRef.current = track.id;
      const token = await getIdToken();
      if (token) {
        await logPlayToBackend(token, track, 10);
      }
    }, 10_000);

    return () => clearTimeout(timer);
  }, [isPlaying, currentTrack, getIdToken]);

  const playTrack = useCallback(
    async (track: SargamTrack, candidatePool: SargamTrack[] = []) => {
      if (!isAuthorizedRef.current) {
        pendingPlayRef.current = { track, candidatePool };
        promptForLogin(track.title);
        return;
      }

      setPlaybackError(null);
      retriedTrackIdsRef.current.delete(track.id);

      try {
        await ensureTrackPlayerReady();

        const resolution = await resolveNativeStreamWithDetails(track);
        const primaryNative = resolution.url
          ? buildAddTrackFromUrl(track, resolution.url, {
              duration: resolution.duration,
              isPreview: resolution.isPreview,
            })
          : null;
        if (!primaryNative) {
          setPlaybackError(
            `Unable to play "${track.title}". Both JioSaavn and Deezer failed (${resolution.error || 'no direct stream available'}).`
          );
          return;
        }

        // Re-check auth after async resolution in case user signed out mid-flight
        if (!isAuthorizedRef.current) {
          return;
        }

        const resolvedTrack: SargamTrack = Object.freeze({
          ...track,
          duration:
            resolution.duration && resolution.duration > 0
              ? resolution.duration
              : track.duration,
          isPreview: Boolean(resolution.isPreview),
        });

        // Build decoupled smart queue (excludes current track + same-base-title variants)
        const smartCandidates = buildSmartQueue(resolvedTrack, candidatePool, playedHistoryRef.current, 12);
        originalUpcomingOrderRef.current = smartCandidates;
        const upcomingQueue = isShuffleRef.current
          ? shuffleTracks(smartCandidates)
          : smartCandidates;
        const nextQueue = [resolvedTrack, ...upcomingQueue];

        trackByIdRef.current.set(resolvedTrack.id, resolvedTrack);
        for (const c of upcomingQueue) {
          trackByIdRef.current.set(c.id, c);
        }

        nativeTrackByIdRef.current.clear();
        nativeTrackByIdRef.current.set(resolvedTrack.id, primaryNative);

        playedHistoryRef.current.add(resolvedTrack.id);
        currentTrackRef.current = resolvedTrack;
        queueRef.current = nextQueue;
        setCurrentTrack(resolvedTrack);
        setQueue(nextQueue);
        loggedTrackIdRef.current = null;

        const playQueueVersion = ++queueVersionRef.current;

        await TrackPlayer.reset();
        await TrackPlayer.setRepeatMode(toNativeRepeatMode(repeatModeRef.current));
        await TrackPlayer.add([primaryNative]);
        await TrackPlayer.play();

        // Resolve & append upcoming direct native streams asynchronously so start is instant
        void (async () => {
          const resolved: AddTrack[] = [];
          for (const cand of upcomingQueue.slice(0, 8)) {
            if (!isAuthorizedRef.current || queueVersionRef.current !== playQueueVersion) return;
            const nativeItem = await toNativeAddTrack(cand);
            if (nativeItem) {
              nativeTrackByIdRef.current.set(cand.id, nativeItem);
              resolved.push(nativeItem);
            }
          }
          if (
            resolved.length > 0 &&
            isAuthorizedRef.current &&
            queueVersionRef.current === playQueueVersion &&
            currentTrackRef.current?.id === resolvedTrack.id
          ) {
            await TrackPlayer.add(resolved).catch(() => { });
          }
        })();
      } catch (err) {
        setPlaybackError(err instanceof Error ? err.message : 'Unable to start native playback.');
      }
    },
    [promptForLogin]
  );

  // Close login prompt and resume the track the guest tried to play once signed in
  useEffect(() => {
    if (!isAuthorized) return;
    setAuthPromptVisible(false);

    const pending = pendingPlayRef.current;
    if (pending) {
      pendingPlayRef.current = null;
      void playTrack(pending.track, pending.candidatePool);
    }
  }, [isAuthorized, playTrack]);

  const togglePlayPause = useCallback(async () => {
    if (!isAuthorizedRef.current) {
      promptForLogin(currentTrackRef.current?.title);
      return;
    }
    try {
      await ensureTrackPlayerReady();
      if (isPlaying) {
        await TrackPlayer.pause();
      } else {
        await TrackPlayer.play();
      }
    } catch (err) {
      setPlaybackError(err instanceof Error ? err.message : 'Playback control failed.');
    }
  }, [isPlaying, promptForLogin]);

  const skipNext = useCallback(async () => {
    if (!isAuthorizedRef.current) {
      promptForLogin();
      return;
    }
    try {
      await TrackPlayer.skipToNext();
    } catch {
      // End of queue
    }
  }, [promptForLogin]);

  const skipPrevious = useCallback(async () => {
    if (!isAuthorizedRef.current) {
      promptForLogin();
      return;
    }
    try {
      await TrackPlayer.skipToPrevious();
    } catch {
      await TrackPlayer.seekTo(0).catch(() => { });
    }
  }, [promptForLogin]);

  const seekTo = useCallback(
    async (seconds: number) => {
      if (!isAuthorizedRef.current) {
        promptForLogin();
        return;
      }
      try {
        await TrackPlayer.seekTo(Math.max(0, seconds));
      } catch { }
    },
    [promptForLogin]
  );

  const toggleShuffle = useCallback(async () => {
    const current = currentTrackRef.current;
    const upcoming = queueRef.current.filter((t) => t.id !== current?.id);
    const nextShuffle = !isShuffleRef.current;

    let reorderedUpcoming: SargamTrack[];
    if (nextShuffle) {
      // Save unshuffled order before shuffling so toggling off restores it cleanly
      originalUpcomingOrderRef.current = upcoming;
      reorderedUpcoming = shuffleTracks(upcoming);
    } else {
      // Restore sensible unshuffled order without losing or duplicating tracks
      const remainingById = new Map(upcoming.map((t) => [t.id, t]));
      const restored: SargamTrack[] = [];
      for (const orig of originalUpcomingOrderRef.current) {
        const match = remainingById.get(orig.id);
        if (match) {
          restored.push(match);
          remainingById.delete(orig.id);
        }
      }
      // Append any remaining tracks that weren't in the saved snapshot
      for (const leftover of remainingById.values()) {
        restored.push(leftover);
      }
      reorderedUpcoming = restored;
    }

    const nextQueue = current ? [current, ...reorderedUpcoming] : reorderedUpcoming;
    queueVersionRef.current += 1;
    isShuffleRef.current = nextShuffle;
    queueRef.current = nextQueue;
    setIsShuffle(nextShuffle);
    setQueue(nextQueue);

    if (current && isAuthorizedRef.current) {
      await syncNativeUpcomingQueue(reorderedUpcoming);
    }
  }, [syncNativeUpcomingQueue]);

  const removeFromQueue = useCallback(
    async (trackId: string) => {
      if (!isAuthorizedRef.current) {
        promptForLogin();
        return;
      }
      const current = currentTrackRef.current;
      // Never remove the currently playing track
      if (!trackId || current?.id === trackId) return;

      const upcoming = queueRef.current.filter(
        (t) => t.id !== current?.id && t.id !== trackId
      );
      originalUpcomingOrderRef.current = originalUpcomingOrderRef.current.filter(
        (t) => t.id !== trackId
      );
      const nextQueue = current ? [current, ...upcoming] : upcoming;

      queueVersionRef.current += 1;
      queueRef.current = nextQueue;
      setQueue(nextQueue);

      if (current) {
        await syncNativeUpcomingQueue(upcoming);
      }
    },
    [promptForLogin, syncNativeUpcomingQueue]a
  );

  const moveQueueItem = useCallback(
    async (trackId: string, direction: 'up' | 'down') => {
      if (!isAuthorizedRef.current) {
        promptForLogin();
        return;
      }
      const current = currentTrackRef.current;
      if (!trackId || current?.id === trackId) return;

      const upcoming = queueRef.current.filter((t) => t.id !== current?.id);
      const idx = upcoming.findIndex((t) => t.id === trackId);
      if (idx === -1) return;

      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= upcoming.length) return;

      const reordered = [...upcoming];
      const [moved] = reordered.splice(idx, 1);
      reordered.splice(targetIdx, 0, moved);

      // Keep unshuffled snapshot in sync when shuffle is OFF
      if (!isShuffleRef.current) {
        originalUpcomingOrderRef.current = reordered;
      }

      const nextQueue = current ? [current, ...reordered] : reordered;
      queueVersionRef.current += 1;
      queueRef.current = nextQueue;
      setQueue(nextQueue);

      if (current) {
        await syncNativeUpcomingQueue(reordered);
      }
    },
    [promptForLogin, syncNativeUpcomingQueue]
  );

  const clearUpcomingQueue = useCallback(async () => {
    if (!isAuthorizedRef.current) {
      promptForLogin();
      return;
    }
    const current = currentTrackRef.current;
    const nextQueue = current ? [current] : [];

    queueVersionRef.current += 1;
    originalUpcomingOrderRef.current = [];
    queueRef.current = nextQueue;
    setQueue(nextQueue);

    if (current) {
      await syncNativeUpcomingQueue([]);
    }
  }, [promptForLogin, syncNativeUpcomingQueue]);

  const playNext = useCallback(
    async (track: SargamTrack) => {
      if (!isAuthorizedRef.current) {
        promptForLogin(track.title);
        return;
      }
      const current = currentTrackRef.current;
      if (!current) {
        await playTrack(track);
        return;
      }
      // Do not duplicate or displace the currently playing track
      if (track.id === current.id) return;

      const rest = queueRef.current.filter(
        (t) => t.id !== current.id && t.id !== track.id
      );
      const nextUpcoming = [track, ...rest];
      const nextQueue = [current, ...nextUpcoming];

      // Put at front of saved unshuffled order so disabling shuffle preserves intent
      originalUpcomingOrderRef.current = [
        track,
        ...originalUpcomingOrderRef.current.filter((t) => t.id !== track.id),
      ];
      trackByIdRef.current.set(track.id, track);

      const version = ++queueVersionRef.current;
      queueRef.current = nextQueue;
      setQueue(nextQueue);

      // Ensure native stream is resolved before syncing if not already cached
      if (!nativeTrackByIdRef.current.has(track.id)) {
        const resolved = await toNativeAddTrack(track);
        if (
          !isAuthorizedRef.current ||
          queueVersionRef.current !== version ||
          currentTrackRef.current?.id !== current.id
        ) {
          return;
        }
        if (resolved) {
          nativeTrackByIdRef.current.set(track.id, resolved);
        }
      }

      await syncNativeUpcomingQueue(nextUpcoming);
    },
    [playTrack, promptForLogin, syncNativeUpcomingQueue]
  );

  const cycleRepeatMode = useCallback(async () => {
    const idx = REPEAT_CYCLE.indexOf(repeatModeRef.current);
    const nextMode = REPEAT_CYCLE[(idx + 1) % REPEAT_CYCLE.length];
    repeatModeRef.current = nextMode;
    setRepeatMode(nextMode);
    try {
      await ensureTrackPlayerReady();
      await TrackPlayer.setRepeatMode(toNativeRepeatMode(nextMode));
    } catch {
      // Safe fallback; will be applied again on next playTrack()
    }
  }, []);

  const setSleepTimerOption = useCallback(
    (option: SleepTimerOption) => {
      cancelSleepTimer();
      if (option === 'off') return;

      if (option === 'end-of-track') {
        sleepTimerRef.current = 'end-of-track';
        sleepEndTrackIdRef.current = currentTrackRef.current?.id ?? null;
        setSleepTimer('end-of-track');
        setSleepTimerRemainingSec(null);
        return;
      }

      const minutes = parseInt(option, 10);
      if (!Number.isFinite(minutes) || minutes <= 0) return;

      const deadline = Date.now() + minutes * 60_000;
      sleepDeadlineRef.current = deadline;
      sleepTimerRef.current = option;
      setSleepTimer(option);
      setSleepTimerRemainingSec(minutes * 60);

      sleepIntervalRef.current = setInterval(() => {
        const currentDeadline = sleepDeadlineRef.current;
        if (!currentDeadline) {
          cancelSleepTimer();
          return;
        }
        const remaining = Math.max(0, Math.ceil((currentDeadline - Date.now()) / 1000));
        if (remaining <= 0) {
          cancelSleepTimer();
          void TrackPlayer.pause().catch(() => {});
        } else {
          setSleepTimerRemainingSec(remaining);
        }
      }, 1000);
    },
    [cancelSleepTimer]
  );

  const clearError = useCallback(() => setPlaybackError(null), []);

  return (
    <PlayerContext.Provider
      value={{
        currentTrack,
        queue,
        isPlaying,
        isBuffering,
        playbackError,
        isShuffle,
        repeatMode,
        sleepTimer,
        sleepTimerRemainingSec,
        playTrack,
        togglePlayPause,
        skipNext,
        skipPrevious,
        seekTo,
        toggleShuffle,
        cycleRepeatMode,
        setSleepTimerOption,
        removeFromQueue,
        moveQueueItem,
        clearUpcomingQueue,
        playNext,
        clearError,
      }}
    >
      {children}
      <AuthPromptModal
        visible={authPromptVisible}
        trackTitle={authPromptTrackTitle}
        error={authError}
        onGoogleSignIn={signInWithGoogle}
        onDismiss={dismissAuthPrompt}
      />
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used within PlayerProvider');
  return ctx;
}

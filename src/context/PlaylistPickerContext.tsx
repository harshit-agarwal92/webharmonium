'use client';

import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X, Plus, ListMusic, Check, Sparkles, Loader2, AlertCircle } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import {
  getUserPlaylists,
  createPlaylist,
  addSongToPlaylist,
  type DbPlaylist,
  type DbSong,
} from '@/lib/db';
import { SafeCoverImage } from '@/components/SafeCoverImage';
import { cn } from '@/lib/utils';

interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'info' | 'error';
}

interface PlaylistPickerContextType {
  openPlaylistPicker: (track: DbSong | Record<string, unknown>) => void;
  closePlaylistPicker: () => void;
  showToast: (message: string, tone?: 'success' | 'info' | 'error') => void;
  playlistVersion: number;
  notifyPlaylistsChanged: () => void;
}

const PlaylistPickerContext = createContext<PlaylistPickerContextType | undefined>(undefined);

export function PlaylistPickerProvider({ children }: { children: React.ReactNode }) {
  const { user, isAdmin } = useAuth();
  const [selectedTrack, setSelectedTrack] = useState<DbSong | null>(null);
  const [playlists, setPlaylists] = useState<DbPlaylist[]>([]);
  const [loading, setLoading] = useState(false);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [playlistVersion, setPlaylistVersion] = useState(0);

  const notifyPlaylistsChanged = useCallback(() => {
    setPlaylistVersion((v) => v + 1);
  }, []);

  const showToast = useCallback((message: string, tone: 'success' | 'info' | 'error' = 'success') => {
    const id = Date.now();
    setToast({ id, message, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      setToast((prev) => (prev?.id === toast.id ? null : prev));
    }, 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const loadPlaylists = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const data = await getUserPlaylists(user.uid);
      setPlaylists(data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load playlists.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  const openPlaylistPicker = useCallback(
    (rawTrack: DbSong | Record<string, unknown>) => {
      const t = rawTrack as Record<string, unknown>;
      const id = String(t.id || t.saavn_id || t.videoId || t.url || t.name || '').trim();
      if (!id) return;

      if (!user) {
        showToast('Sign in to save tracks to a playlist.', 'info');
        return;
      }

      const normalized: DbSong = {
        id,
        name: String(t.title || t.name || 'Unknown Track'),
        artist: String(t.artist || 'Unknown Artist'),
        image: String(t.coverUrl || t.image || ''),
        url: String(t.audioUrl || t.url || ''),
      };
      setSelectedTrack(normalized);
      setNewPlaylistName('');
      setError(null);
      void loadPlaylists();
    },
    [user, loadPlaylists, showToast]
  );

  const closePlaylistPicker = useCallback(() => {
    setSelectedTrack(null);
    setError(null);
    setAddingId(null);
  }, []);

  // Close on Escape key
  useEffect(() => {
    if (!selectedTrack) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closePlaylistPicker();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [selectedTrack, closePlaylistPicker]);

  const handleAddToPlaylist = useCallback(
    async (playlist: DbPlaylist) => {
      if (!selectedTrack || addingId) return;
      setAddingId(playlist.id);
      setError(null);

      try {
        const res = await addSongToPlaylist(playlist.id, selectedTrack);
        if (!res.success) {
          setError(res.error || 'Could not add song to playlist.');
          showToast(res.error || 'Failed to add song.', 'error');
          return;
        }

        if (res.duplicate) {
          showToast(`Already in "${playlist.name}"`, 'info');
        } else {
          setPlaylists((prev) =>
            prev.map((pl) =>
              pl.id === playlist.id
                ? { ...pl, songs: [...(pl.songs || []), selectedTrack] }
                : pl
            )
          );
          notifyPlaylistsChanged();
          showToast(`Added to "${playlist.name}"`, 'success');
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Could not add song.';
        setError(msg);
        showToast(msg, 'error');
      } finally {
        setAddingId(null);
      }
    },
    [selectedTrack, addingId, showToast, notifyPlaylistsChanged]
  );

  const handleCreatePlaylist = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      const trimmed = newPlaylistName.trim();
      if (!trimmed || creating) return;
      setCreating(true);
      setError(null);

      try {
        const res = await createPlaylist(trimmed);
        if (!res.success || !res.data) {
          setError(res.error || 'Could not create playlist.');
          return;
        }
        const created = { ...res.data, songs: [] };
        setPlaylists((prev) => [created, ...prev]);
        setNewPlaylistName('');
        notifyPlaylistsChanged();
        showToast(`Created "${created.name}"`, 'success');

        // Automatically add the selected track into the newly created playlist
        if (selectedTrack) {
          const addRes = await addSongToPlaylist(created.id, selectedTrack);
          if (addRes.success && !addRes.duplicate) {
            setPlaylists((prev) =>
              prev.map((pl) =>
                pl.id === created.id ? { ...pl, songs: [selectedTrack] } : pl
              )
            );
            notifyPlaylistsChanged();
            showToast(`Added to "${created.name}"`, 'success');
          }
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not create playlist.');
      } finally {
        setCreating(false);
      }
    },
    [newPlaylistName, creating, selectedTrack, showToast, notifyPlaylistsChanged]
  );

  const ownPlaylists = playlists.filter((p) => !p.is_curated);
  const curatedPlaylists = isAdmin ? playlists.filter((p) => p.is_curated) : [];

  const isTrackInPlaylist = (pl: DbPlaylist) => {
    if (!selectedTrack) return false;
    return (pl.songs || []).some((s) => String(s.id) === String(selectedTrack.id));
  };

  return (
    <PlaylistPickerContext.Provider value={{ openPlaylistPicker, closePlaylistPicker, showToast, playlistVersion, notifyPlaylistsChanged }}>
      {children}

      {/* Add to Playlist Modal */}
      <AnimatePresence>
        {selectedTrack && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[130] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={closePlaylistPicker}
          >
            <motion.div
              initial={{ y: 40, opacity: 0, scale: 0.98 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 40, opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-md bg-[#130f1c] border border-white/15 rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 shadow-2xl max-h-[85dvh] flex flex-col gap-4"
            >
              {/* Header */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl overflow-hidden bg-[#1e1829] shrink-0 border border-white/10">
                    <SafeCoverImage src={selectedTrack.image} alt={selectedTrack.name || 'Track'} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#EC4899]">Add to Playlist</p>
                    <h3 className="text-sm font-bold text-white truncate">{selectedTrack.name}</h3>
                    <p className="text-[11px] text-white/50 truncate">{selectedTrack.artist}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closePlaylistPicker}
                  aria-label="Close playlist picker"
                  className="p-2 rounded-full bg-white/5 hover:bg-white/15 text-white/60 hover:text-white transition-colors shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Create New Playlist */}
              <form onSubmit={handleCreatePlaylist} className="flex items-center gap-2">
                <input
                  type="text"
                  value={newPlaylistName}
                  onChange={(e) => setNewPlaylistName(e.target.value)}
                  placeholder="New playlist name..."
                  className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white placeholder-white/35 outline-none focus:border-[#EC4899]/60"
                />
                <button
                  type="submit"
                  disabled={!newPlaylistName.trim() || creating}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#EC4899] to-[#8B5CF6] text-white text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shrink-0 disabled:opacity-40 cursor-pointer"
                >
                  {creating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                  <span>Create</span>
                </button>
              </form>

              {error && (
                <div className="flex items-center gap-2 p-2.5 rounded-xl bg-red-500/15 border border-red-500/30 text-red-200 text-xs">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Playlists List */}
              <div className="flex-1 overflow-y-auto custom-scrollbar space-y-4 pr-1 min-h-[120px]">
                {loading ? (
                  <div className="py-8 flex items-center justify-center gap-2 text-xs text-white/50">
                    <Loader2 className="w-4 h-4 animate-spin text-[#EC4899]" />
                    <span>Loading playlists...</span>
                  </div>
                ) : (
                  <>
                    <div className="space-y-1.5">
                      <p className="text-[10px] font-black uppercase tracking-[0.2em] text-white/40 px-1">Your Playlists</p>
                      {ownPlaylists.length === 0 ? (
                        <p className="text-xs text-white/40 px-1 py-2">No playlists yet. Create one above.</p>
                      ) : (
                        ownPlaylists.map((pl) => {
                          const alreadyAdded = isTrackInPlaylist(pl);
                          const isBusy = addingId === pl.id;
                          return (
                            <button
                              key={pl.id}
                              type="button"
                              onClick={() => void handleAddToPlaylist(pl)}
                              disabled={isBusy}
                              className={cn(
                                'w-full flex items-center justify-between gap-3 p-2.5 rounded-xl border transition-colors text-left cursor-pointer',
                                alreadyAdded
                                  ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-200'
                                  : 'bg-white/[0.03] border-white/[0.06] hover:bg-white/[0.08] text-white'
                              )}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                                  <ListMusic className="w-4 h-4 text-[#8B5CF6]" />
                                </div>
                                <div className="min-w-0">
                                  <p className="text-xs font-bold truncate">{pl.name}</p>
                                  <p className="text-[10px] text-white/45">{pl.songs?.length || 0} tracks</p>
                                </div>
                              </div>
                              {isBusy ? (
                                <Loader2 className="w-4 h-4 animate-spin text-[#EC4899] shrink-0" />
                              ) : alreadyAdded ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase text-emerald-300 shrink-0">
                                  <Check className="w-3.5 h-3.5" /> Added
                                </span>
                              ) : (
                                <Plus className="w-4 h-4 text-white/50 shrink-0" />
                              )}
                            </button>
                          );
                        })
                      )}
                    </div>

                    {isAdmin && (
                      <div className="space-y-1.5 pt-2 border-t border-white/10">
                        <p className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-300/80 px-1 flex items-center gap-1.5">
                          <Sparkles className="w-3 h-3" /> Curated / Featured Playlists
                        </p>
                        {curatedPlaylists.length === 0 ? (
                          <p className="text-xs text-white/40 px-1 py-2">No curated playlists yet.</p>
                        ) : (
                          curatedPlaylists.map((pl) => {
                            const alreadyAdded = isTrackInPlaylist(pl);
                            const isBusy = addingId === pl.id;
                            return (
                              <button
                                key={pl.id}
                                type="button"
                                onClick={() => void handleAddToPlaylist(pl)}
                                disabled={isBusy}
                                className={cn(
                                  'w-full flex items-center justify-between gap-3 p-2.5 rounded-xl border transition-colors text-left cursor-pointer',
                                  alreadyAdded
                                    ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-200'
                                    : 'bg-amber-500/[0.06] border-amber-400/20 hover:bg-amber-500/[0.12] text-white'
                                )}
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <div className="w-9 h-9 rounded-lg bg-amber-500/15 flex items-center justify-center shrink-0">
                                    <Sparkles className="w-4 h-4 text-amber-300" />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-xs font-bold truncate">{pl.name}</p>
                                    <p className="text-[10px] text-white/45">{pl.songs?.length || 0} tracks · Featured</p>
                                  </div>
                                </div>
                                {isBusy ? (
                                  <Loader2 className="w-4 h-4 animate-spin text-amber-300 shrink-0" />
                                ) : alreadyAdded ? (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase text-emerald-300 shrink-0">
                                    <Check className="w-3.5 h-3.5" /> Added
                                  </span>
                                ) : (
                                  <Plus className="w-4 h-4 text-amber-200/70 shrink-0" />
                                )}
                              </button>
                            );
                          })
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Global Toast Notification (positioned safely above fixed mini-player) */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            className={cn(
              'fixed bottom-[calc(148px+env(safe-area-inset-bottom))] lg:bottom-24 left-1/2 -translate-x-1/2 z-[140] px-4 py-2.5 rounded-full text-xs font-bold shadow-2xl border backdrop-blur-md whitespace-nowrap',
              toast.tone === 'success' && 'bg-emerald-950/90 border-emerald-400/40 text-emerald-200',
              toast.tone === 'info' && 'bg-[#1a1428]/95 border-white/20 text-white',
              toast.tone === 'error' && 'bg-red-950/90 border-red-400/40 text-red-200'
            )}
          >
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>
    </PlaylistPickerContext.Provider>
  );
}

export function usePlaylistPicker() {
  const ctx = useContext(PlaylistPickerContext);
  if (!ctx) {
    throw new Error('usePlaylistPicker must be used within a PlaylistPickerProvider');
  }
  return ctx;
}

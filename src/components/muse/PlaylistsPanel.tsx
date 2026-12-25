'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { FolderHeart, Plus, Play, Trash2, Loader2, Sparkles, Music, X, ChevronDown, ChevronUp } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { usePlaylistPicker } from '@/context/PlaylistPickerContext';
import {
  getUserPlaylists,
  createPlaylist,
  deletePlaylist,
  removeSongFromPlaylist,
  type DbPlaylist,
  type DbSong,
} from '@/lib/db';
import { SafeCoverImage } from '@/components/SafeCoverImage';

interface PlaylistsPanelProps {
  onPlaySong: (song: DbSong, queue?: DbSong[]) => void;
}

export function PlaylistsPanel({ onPlaySong }: PlaylistsPanelProps) {
  const { user } = useAuth();
  const { playlistVersion, notifyPlaylistsChanged, showToast } = usePlaylistPicker();

  const [playlists, setPlaylists] = useState<DbPlaylist[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const loadPlaylists = useCallback(async () => {
    if (!user) {
      setPlaylists([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await getUserPlaylists(user.uid);
      setPlaylists(data || []);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadPlaylists();
  }, [loadPlaylists, playlistVersion]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed || creating) return;
    if (!user) {
      showToast('Sign in to create a playlist.', 'info');
      return;
    }

    setCreating(true);
    try {
      const res = await createPlaylist(trimmed);
      if (!res.success || !res.data) {
        showToast(res.error || 'Could not create playlist.', 'error');
        return;
      }
      setNewName('');
      setShowCreateForm(false);
      notifyPlaylistsChanged();
      showToast(`Created "${res.data.name}"`, 'success');
    } finally {
      setCreating(false);
    }
  };

  const handleDeletePlaylist = async (pl: DbPlaylist) => {
    if (!confirm(`Delete playlist "${pl.name}"?`)) return;
    const res = await deletePlaylist(pl.id);
    if (res.success) {
      setPlaylists((prev) => prev.filter((item) => item.id !== pl.id));
      notifyPlaylistsChanged();
      showToast(`Deleted "${pl.name}"`, 'info');
    } else {
      showToast(res.error || 'Could not delete playlist.', 'error');
    }
  };

  const handleRemoveTrack = async (playlistId: string, song: DbSong) => {
    const res = await removeSongFromPlaylist(playlistId, song.id);
    if (res.success) {
      setPlaylists((prev) =>
        prev.map((pl) =>
          pl.id === playlistId
            ? { ...pl, songs: (pl.songs || []).filter((s) => String(s.id) !== String(song.id)) }
            : pl
        )
      );
      showToast(`Removed "${song.name}"`, 'info');
    } else {
      showToast(res.error || 'Could not remove track.', 'error');
    }
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-2xl font-black flex items-center gap-2 text-white">
            <FolderHeart className="w-6 h-6 text-[#8B5CF6]" /> Your Playlists
          </h3>
          <p className="text-xs text-white/45 mt-1 font-medium">
            {user ? `${playlists.length} ${playlists.length === 1 ? 'playlist' : 'playlists'} synced with your account` : 'Sign in to view and manage your playlists'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateForm((v) => !v)}
          className="px-5 py-2.5 bg-gradient-to-r from-[#EC4899] to-[#8B5CF6] rounded-full text-xs font-black uppercase tracking-wider text-white flex items-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer"
        >
          {showCreateForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          <span>{showCreateForm ? 'Cancel' : 'Create Playlist'}</span>
        </button>
      </div>

      {showCreateForm && (
        <form onSubmit={handleCreate} className="flex flex-col sm:flex-row gap-2.5 p-4 rounded-2xl bg-white/[0.04] border border-white/10">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Enter playlist name..."
            autoFocus
            className="flex-1 bg-black/40 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder-white/35 outline-none focus:border-[#EC4899]/60"
          />
          <button
            type="submit"
            disabled={!newName.trim() || creating}
            className="px-6 py-2.5 rounded-xl bg-white text-black text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            <span>Save</span>
          </button>
        </form>
      )}

      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3 text-white/50">
          <Loader2 className="w-7 h-7 animate-spin text-[#EC4899]" />
          <p className="text-xs font-bold uppercase tracking-widest">Loading your playlists...</p>
        </div>
      ) : playlists.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center rounded-3xl border border-white/10 bg-white/[0.02]">
          <FolderHeart className="w-14 h-14 text-white/15 mb-4" />
          <p className="text-sm font-bold text-white/70 mb-1">
            {user ? 'No playlists yet' : 'Sign in to view your playlists'}
          </p>
          <p className="text-xs text-white/40 max-w-sm">
            {user
              ? 'Click "Create Playlist" above or use the + button on any song card to start building your collection.'
              : 'Your saved playlists sync directly with your Sargam account.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {playlists.map((pl) => {
            const songs = pl.songs || [];
            const isExpanded = expandedId === pl.id;
            const cover = pl.cover_url || songs[0]?.image || '';

            return (
              <div
                key={pl.id}
                className="rounded-2xl bg-[#120f1a] border border-white/10 overflow-hidden flex flex-col"
              >
                <div className="p-4 flex items-center gap-3.5">
                  <div className="w-16 h-16 rounded-xl overflow-hidden bg-[#1e1829] shrink-0 border border-white/10 flex items-center justify-center">
                    {cover ? (
                      <SafeCoverImage src={cover} alt={pl.name} />
                    ) : (
                      <Music className="w-6 h-6 text-[#8B5CF6]" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h4 className="text-base font-bold text-white truncate">{pl.name}</h4>
                      {pl.is_curated && (
                        <span className="inline-flex items-center gap-0.5 text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 shrink-0">
                          <Sparkles className="w-2.5 h-2.5" /> Curated
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-white/45 mt-0.5">
                      {songs.length} {songs.length === 1 ? 'track' : 'tracks'}
                    </p>
                  </div>
                </div>

                <div className="px-4 pb-4 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {songs.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => onPlaySong(songs[0], songs)}
                        className="px-4 py-1.5 rounded-full bg-gradient-to-r from-[#EC4899] to-[#8B5CF6] text-white text-xs font-bold flex items-center gap-1.5 hover:scale-105 transition-transform cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" /> Play
                      </button>
                    ) : (
                      <span className="text-xs text-white/30 italic">Empty playlist</span>
                    )}

                    {songs.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : pl.id)}
                        className="px-3 py-1.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-white/75 flex items-center gap-1 cursor-pointer"
                      >
                        <span>{isExpanded ? 'Hide' : 'Tracks'}</span>
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>
                    )}
                  </div>

                  {!pl.is_curated && (
                    <button
                      type="button"
                      onClick={() => void handleDeletePlaylist(pl)}
                      className="p-2 rounded-lg text-white/40 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                      title="Delete playlist"
                      aria-label="Delete playlist"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {isExpanded && songs.length > 0 && (
                  <div className="border-t border-white/10 bg-black/30 divide-y divide-white/5 max-h-60 overflow-y-auto custom-scrollbar">
                    {songs.map((song, idx) => (
                      <div
                        key={`${pl.id}-${song.id}-${idx}`}
                        onClick={() => onPlaySong(song, songs)}
                        className="flex items-center gap-2.5 px-3.5 py-2 hover:bg-white/5 cursor-pointer group"
                      >
                        <div className="w-8 h-8 rounded-md overflow-hidden bg-white/10 shrink-0">
                          <SafeCoverImage src={song.image} alt={song.name || 'Track'} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-white truncate">{song.name}</p>
                          <p className="text-[10px] text-white/45 truncate">{song.artist}</p>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleRemoveTrack(pl.id, song);
                          }}
                          className="p-1.5 rounded text-white/30 hover:text-red-400 opacity-70 group-hover:opacity-100 cursor-pointer"
                          aria-label="Remove track"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}

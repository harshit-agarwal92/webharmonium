'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import {
  getFavorites,
  addFavorite,
  removeFavorite,
  getUserPlaylists,
  createPlaylist,
  type DbSong,
  type DbPlaylist,
} from '@/lib/db';

export function useUserLibrary() {
  const { user } = useAuth();
  const [likedSongs, setLikedSongs] = useState<DbSong[]>([]);
  const [playlists, setPlaylists] = useState<DbPlaylist[]>([]);
  const [loading, setLoading] = useState(true);

  const loadLibrary = useCallback(async () => {
    if (!user) {
      setLikedSongs([]);
      setPlaylists([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const [favs, pls] = await Promise.all([
        getFavorites(user.uid),
        getUserPlaylists(user.uid),
      ]);
      setLikedSongs(favs || []);
      setPlaylists(pls || []);
    } catch (e) {
      console.error('[useUserLibrary] Supabase library fetch error:', e);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    void loadLibrary();
  }, [loadLibrary]);

  const toggleLike = async (song: DbSong) => {
    if (!user) return false;

    const isLiked = likedSongs.some((s) => String(s.id) === String(song.id));

    try {
      if (isLiked) {
        const updated = likedSongs.filter((s) => String(s.id) !== String(song.id));
        setLikedSongs(updated);
        localStorage.setItem('sargam_favorites', JSON.stringify(updated));
        await removeFavorite(user.uid, song.id);
        return false;
      } else {
        const songData: DbSong = {
          id: String(song.id),
          name: song.name,
          artist: song.artist,
          image: song.image,
          url: song.url,
        };
        const updated = [songData, ...likedSongs];
        setLikedSongs(updated);
        localStorage.setItem('sargam_favorites', JSON.stringify(updated));
        await addFavorite(user.uid, songData);
        return true;
      }
    } catch (e) {
      console.error('[useUserLibrary] Error toggling like:', e);
      return isLiked;
    }
  };

  const addPlaylist = async (name: string, description?: string) => {
    const res = await createPlaylist(name, description);
    if (res.success && res.data) {
      setPlaylists((prev) => [res.data!, ...prev]);
    }
    return res;
  };

  const isSongLiked = (songId: string) => {
    return likedSongs.some((s) => String(s.id) === String(songId));
  };

  return { likedSongs, playlists, loading, toggleLike, addPlaylist, isSongLiked, refreshLibrary: loadLibrary };
}

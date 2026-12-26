import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
} from 'react';
import { useAuth } from '@/context/AuthContext';
import { fetchMyFavorites, setFavorite } from '@/lib/apiClient';
import type { SargamTrack } from '@/types/music';

interface FavoritesContextValue {
  favorites: SargamTrack[];
  loading: boolean;
  isFavorite: (trackId: string | null | undefined) => boolean;
  toggleFavorite: (track: SargamTrack) => Promise<{ ok: boolean; error?: string }>;
  refreshFavorites: () => Promise<void>;
}

const FavoritesContext = createContext<FavoritesContextValue | undefined>(undefined);

export function FavoritesProvider({ children }: { children: React.ReactNode }) {
  const { user, getIdToken, refreshProfile } = useAuth();
  const [favorites, setFavorites] = useState<SargamTrack[]>([]);
  const [loading, setLoading] = useState(false);

  const favoriteIds = useMemo(
    () => new Set(favorites.map((t) => t.id)),
    [favorites]
  );

  const refreshFavorites = useCallback(async () => {
    if (!user) {
      setFavorites([]);
      return;
    }
    setLoading(true);
    try {
      const token = await getIdToken();
      if (!token) return;
      const list = await fetchMyFavorites(token);
      setFavorites(list);
    } catch {
      // Keep previous list on transient network error
    } finally {
      setLoading(false);
    }
  }, [user, getIdToken]);

  useEffect(() => {
    void refreshFavorites();
  }, [refreshFavorites]);

  const isFavorite = useCallback(
    (trackId: string | null | undefined) => {
      if (!trackId) return false;
      return favoriteIds.has(trackId);
    },
    [favoriteIds]
  );

  const toggleFavorite = useCallback(
    async (track: SargamTrack): Promise<{ ok: boolean; error?: string }> => {
      if (!user) {
        return { ok: false, error: 'Please sign in to like songs.' };
      }
      const token = await getIdToken();
      if (!token) {
        return { ok: false, error: 'Session expired. Please sign in again.' };
      }

      const nextFavorite = !favoriteIds.has(track.id);
      const prevFavorites = favorites;

      // Optimistic UI update so heart icons respond instantly
      setFavorites((prev) =>
        nextFavorite
          ? [track, ...prev.filter((t) => t.id !== track.id)]
          : prev.filter((t) => t.id !== track.id)
      );

      try {
        await setFavorite(token, track, nextFavorite);
        void refreshProfile();
        return { ok: true };
      } catch (err) {
        // Revert optimistic update on failure
        setFavorites(prevFavorites);
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Could not update liked songs.',
        };
      }
    },
    [user, getIdToken, favoriteIds, favorites, refreshProfile]
  );

  return (
    <FavoritesContext.Provider
      value={{
        favorites,
        loading,
        isFavorite,
        toggleFavorite,
        refreshFavorites,
      }}
    >
      {children}
    </FavoritesContext.Provider>
  );
}

export function useFavorites() {
  const ctx = useContext(FavoritesContext);
  if (!ctx) throw new Error('useFavorites must be used within FavoritesProvider');
  return ctx;
}

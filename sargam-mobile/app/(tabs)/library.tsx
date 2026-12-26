import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { Heart, ListMusic, LogIn, ChevronRight } from 'lucide-react-native';
import { useAuth } from '@/context/AuthContext';
import { useFavorites } from '@/context/FavoritesContext';
import { usePlayer } from '@/context/PlayerContext';
import { fetchMyPlaylists } from '@/lib/apiClient';
import { CoverImage } from '@/components/CoverImage';
import { COLORS, RADII } from '@/theme/colors';
import type { UserPlaylist } from '@/types/music';

export default function LibraryScreen() {
  const router = useRouter();
  const { user, getIdToken, signInWithGoogle } = useAuth();
  const { favorites, loading: favLoading, toggleFavorite, refreshFavorites } = useFavorites();
  const { playTrack } = usePlayer();

  const [playlists, setPlaylists] = useState<UserPlaylist[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const loadLibrary = useCallback(async () => {
    if (!user) {
      setPlaylists([]);
      return;
    }
    setLoading(true);
    try {
      const token = await getIdToken();
      if (!token) return;
      const [pls] = await Promise.all([
        fetchMyPlaylists(token).catch(() => []),
        refreshFavorites(),
      ]);
      setPlaylists(pls);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user, getIdToken, refreshFavorites]);

  useEffect(() => {
    void loadLibrary();
  }, [loadLibrary]);

  // Refresh playlists whenever returning from Playlist Detail (rename/delete/edit)
  useFocusEffect(
    useCallback(() => {
      if (user) {
        void loadLibrary();
      }
    }, [user, loadLibrary])
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void loadLibrary();
            }}
            tintColor={COLORS.pink}
          />
        }
      >
        <Text style={styles.heading}>Your Library</Text>

        {!user ? (
          <View style={styles.guestCard}>
            <ListMusic size={34} color={COLORS.pink} />
            <Text style={styles.guestTitle}>Sync Your Music</Text>
            <Text style={styles.guestSub}>
              Sign in with Google to access your liked songs and Supabase playlists across web and Android.
            </Text>
            <Pressable
              onPress={() => void signInWithGoogle()}
              style={styles.signInBtn}
            >
              <LogIn size={16} color="#fff" />
              <Text style={styles.signInText}>Sign in with Google</Text>
            </Pressable>
          </View>
        ) : (loading || favLoading) && playlists.length === 0 && favorites.length === 0 ? (
          <View style={styles.loaderWrap}>
            <ActivityIndicator size="large" color={COLORS.pink} />
          </View>
        ) : (
          <>
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <View style={styles.sectionRow}>
                  <Heart size={18} color={COLORS.pink} fill={COLORS.pink} />
                  <Text style={styles.sectionTitle}>Liked Songs ({favorites.length})</Text>
                </View>
                <Pressable
                  onPress={() => router.push('/liked' as Href)}
                  hitSlop={8}
                  style={styles.seeAllBtn}
                >
                  <Text style={styles.seeAllText}>See all</Text>
                  <ChevronRight size={14} color={COLORS.pink} />
                </Pressable>
              </View>
              {favorites.length === 0 ? (
                <Text style={styles.emptyText}>No liked songs yet.</Text>
              ) : (
                favorites.map((song) => (
                  <View key={`fav-${song.id}`} style={styles.itemRow}>
                    <Pressable
                      onPress={() => void playTrack(song, favorites)}
                      style={styles.itemTap}
                    >
                      <CoverImage uri={song.coverUrl} style={styles.art} borderRadius={10} />
                      <View style={styles.meta}>
                        <Text numberOfLines={1} style={styles.title}>{song.title}</Text>
                        <Text numberOfLines={1} style={styles.artist}>{song.artist}</Text>
                      </View>
                    </Pressable>
                    <Pressable
                      onPress={() => void toggleFavorite(song)}
                      hitSlop={8}
                      accessibilityLabel={`Unlike ${song.title}`}
                    >
                      <Heart size={16} color={COLORS.pink} fill={COLORS.pink} />
                    </Pressable>
                  </View>
                ))
              )}
            </View>

            <View style={styles.section}>
              <View style={styles.sectionRow}>
                <ListMusic size={18} color={COLORS.purple} />
                <Text style={styles.sectionTitle}>Playlists ({playlists.length})</Text>
              </View>
              {playlists.length === 0 ? (
                <Text style={styles.emptyText}>No playlists created yet. Add a song from the Full Player to create one.</Text>
              ) : (
                playlists.map((pl) => (
                  <Pressable
                    key={pl.id}
                    onPress={() => router.push(`/playlist/${pl.id}` as Href)}
                    style={styles.itemRow}
                  >
                    <CoverImage uri={pl.cover_url || pl.songs[0]?.coverUrl} style={styles.art} borderRadius={10} />
                    <View style={styles.meta}>
                      <Text numberOfLines={1} style={styles.title}>{pl.name}</Text>
                      <Text numberOfLines={1} style={styles.artist}>
                        {pl.songs.length} {pl.songs.length === 1 ? 'track' : 'tracks'}
                        {pl.is_curated ? ' · Curated' : ''}
                      </Text>
                    </View>
                    <ChevronRight size={18} color={COLORS.textDim} />
                  </Pressable>
                ))
              )}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { flex: 1 },
  content: { padding: 16, paddingBottom: 150 },
  heading: { color: '#fff', fontSize: 26, fontWeight: '900', marginBottom: 18 },
  guestCard: {
    backgroundColor: COLORS.card,
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    gap: 10,
  },
  guestTitle: { color: '#fff', fontSize: 18, fontWeight: '800' },
  guestSub: { color: COLORS.textMuted, fontSize: 13, textAlign: 'center', lineHeight: 19 },
  signInBtn: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.pink,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: RADII.pill,
  },
  signInText: { color: '#fff', fontSize: 13, fontWeight: '800' },
  loaderWrap: { paddingVertical: 50, alignItems: 'center' },
  section: { marginBottom: 24 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  seeAllBtn: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  seeAllText: { color: COLORS.pink, fontSize: 12, fontWeight: '700' },
  sectionTitle: { color: '#fff', fontSize: 17, fontWeight: '800' },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 14,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 8,
  },
  itemTap: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  art: { width: 46, height: 46 },
  meta: { flex: 1, minWidth: 0 },
  title: { color: '#fff', fontSize: 14, fontWeight: '700' },
  artist: { color: COLORS.textMuted, fontSize: 11, marginTop: 2 },
  emptyText: { color: COLORS.textDim, fontSize: 12, paddingVertical: 6 },
});

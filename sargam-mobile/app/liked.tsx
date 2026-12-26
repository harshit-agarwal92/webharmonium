import React from 'react';
import {
  View,
  Text,
  FlatList,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ChevronLeft, Heart, Play, Shuffle } from 'lucide-react-native';
import { useFavorites } from '@/context/FavoritesContext';
import { usePlayer } from '@/context/PlayerContext';
import { CoverImage } from '@/components/CoverImage';
import { COLORS, RADII, SPACING } from '@/theme/colors';

function shuffleCopy<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function LikedSongsScreen() {
  const router = useRouter();
  const { favorites, loading, toggleFavorite, refreshFavorites } = useFavorites();
  const { currentTrack, playTrack } = usePlayer();

  const handlePlayAll = () => {
    if (favorites.length === 0) return;
    void playTrack(favorites[0], favorites);
  };

  const handleShufflePlay = () => {
    if (favorites.length === 0) return;
    const shuffled = shuffleCopy(favorites);
    void playTrack(shuffled[0], shuffled);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          style={styles.iconBtn}
          hitSlop={10}
          accessibilityLabel="Back"
        >
          <ChevronLeft size={24} color={COLORS.text} />
        </Pressable>
        <View style={styles.headerCenter}>
          <Heart size={16} color={COLORS.pink} fill={COLORS.pink} />
          <Text style={styles.headerTitle}>Liked Songs ({favorites.length})</Text>
        </View>
        <View style={styles.iconBtn} />
      </View>

      {loading && favorites.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.pink} />
        </View>
      ) : (
        <FlatList
          data={favorites}
          keyExtractor={(item) => `liked-${item.id}`}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={loading}
              onRefresh={() => void refreshFavorites()}
              tintColor={COLORS.pink}
            />
          }
          ListHeaderComponent={
            favorites.length > 0 ? (
              <View style={styles.actionRow}>
                <Pressable onPress={handlePlayAll} style={styles.playAllBtn}>
                  <Play size={16} color="#fff" fill="#fff" />
                  <Text style={styles.playAllText}>Play All</Text>
                </Pressable>
                <Pressable onPress={handleShufflePlay} style={styles.shuffleBtn}>
                  <Shuffle size={15} color={COLORS.text} />
                  <Text style={styles.shuffleText}>Shuffle</Text>
                </Pressable>
              </View>
            ) : null
          }
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Heart size={36} color={COLORS.textDim} />
              <Text style={styles.emptyTitle}>No liked songs yet</Text>
              <Text style={styles.emptySub}>
                Tap the heart icon on any song or in the Full Player to save it here.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const active = currentTrack?.id === item.id;
            return (
              <View style={[styles.row, active && styles.rowActive]}>
                <Pressable
                  onPress={() => void playTrack(item, favorites)}
                  style={styles.rowTap}
                >
                  <CoverImage uri={item.coverUrl} style={styles.art} borderRadius={10} />
                  <View style={styles.meta}>
                    <Text
                      numberOfLines={1}
                      style={[styles.title, active && { color: COLORS.pink }]}
                    >
                      {item.title}
                    </Text>
                    <Text numberOfLines={1} style={styles.artist}>
                      {item.artist}
                    </Text>
                  </View>
                </Pressable>

                <Pressable
                  onPress={() => void toggleFavorite(item)}
                  style={styles.heartBtn}
                  hitSlop={8}
                  accessibilityLabel={`Unlike ${item.title}`}
                >
                  <Heart size={17} color={COLORS.pink} fill={COLORS.pink} />
                </Pressable>
              </View>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerCenter: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  headerTitle: { color: COLORS.text, fontSize: 16, fontWeight: '800' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  listContent: { paddingHorizontal: 16, paddingBottom: 140 },
  actionRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 6,
    marginBottom: 18,
  },
  playAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.pink,
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: RADII.pill,
  },
  playAllText: { color: '#fff', fontSize: 13, fontWeight: '800' },
  shuffleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: RADII.pill,
  },
  shuffleText: { color: COLORS.text, fontSize: 13, fontWeight: '700' },
  emptyWrap: {
    alignItems: 'center',
    paddingVertical: 80,
    gap: 8,
  },
  emptyTitle: { color: COLORS.text, fontSize: 17, fontWeight: '800' },
  emptySub: {
    color: COLORS.textMuted,
    fontSize: 13,
    textAlign: 'center',
    paddingHorizontal: 24,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.lg,
    paddingVertical: 9,
    paddingHorizontal: 10,
    marginBottom: 8,
  },
  rowActive: {
    backgroundColor: COLORS.cardActive,
    borderColor: 'rgba(236, 72, 153, 0.5)',
  },
  rowTap: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  art: { width: 46, height: 46 },
  meta: { flex: 1, minWidth: 0 },
  title: { color: COLORS.text, fontSize: 14, fontWeight: '700' },
  artist: { color: COLORS.textMuted, fontSize: 11, marginTop: 2 },
  heartBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

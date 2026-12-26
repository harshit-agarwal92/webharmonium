import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  Pressable,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { Search, X, Play, Pause, Heart } from 'lucide-react-native';
import { searchSongs } from '@/lib/apiClient';
import { useFavorites } from '@/context/FavoritesContext';
import { usePlayer } from '@/context/PlayerContext';
import { CoverImage } from '@/components/CoverImage';
import { COLORS, RADII } from '@/theme/colors';
import type { SargamTrack } from '@/types/music';

export default function SearchScreen() {
  const params = useLocalSearchParams<{ q?: string }>();
  const { currentTrack, isPlaying, playTrack } = usePlayer();
  const { isFavorite, toggleFavorite } = useFavorites();

  const [query, setQuery] = useState(typeof params.q === 'string' ? params.q : '');
  const [results, setResults] = useState<SargamTrack[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (typeof params.q === 'string' && params.q !== query) {
      setQuery(params.q);
    }
  }, [params.q]);

  // Debounced 300ms search with AbortController request cancellation
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      abortRef.current?.abort();
      setResults([]);
      setError(null);
      setLoading(false);
      return;
    }

    const timer = setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setLoading(true);
      setError(null);

      try {
        const res = await searchSongs(trimmed, controller.signal);
        if (!controller.signal.aborted) {
          setResults(res.results);
        }
      } catch (err) {
        if ((err as Error)?.name !== 'AbortError' && !controller.signal.aborted) {
          setError('Could not load search results. Please try again.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 300);

    return () => {
      clearTimeout(timer);
    };
  }, [query]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.container}>
        <Text style={styles.heading}>Search</Text>

        <View style={styles.inputWrap}>
          <Search size={18} color={COLORS.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search songs, artists, albums..."
            placeholderTextColor={COLORS.textDim}
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.input}
          />
          {loading ? (
            <ActivityIndicator size="small" color={COLORS.pink} />
          ) : query.length > 0 ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8}>
              <X size={18} color={COLORS.textMuted} />
            </Pressable>
          ) : null}
        </View>

        {error ? (
          <Text style={styles.errorText}>{error}</Text>
        ) : (
          <FlatList
            data={results}
            keyExtractor={(item) => `s-${item.id}`}
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              !loading ? (
                <Text style={styles.emptyText}>
                  {query.trim().length < 2
                    ? 'Type at least 2 characters to search songs and artists.'
                    : `No matches found for "${query.trim()}".`}
                </Text>
              ) : null
            }
            renderItem={({ item }) => {
              const active = currentTrack?.id === item.id;
              const liked = isFavorite(item.id);
              return (
                <View style={[styles.row, active && styles.rowActive]}>
                  <Pressable
                    onPress={() => void playTrack(item, results)}
                    style={({ pressed }) => [styles.rowTap, pressed && { opacity: 0.8 }]}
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
                    accessibilityLabel={liked ? 'Unlike song' : 'Like song'}
                  >
                    <Heart
                      size={16}
                      color={liked ? COLORS.pink : COLORS.textMuted}
                      fill={liked ? COLORS.pink : 'transparent'}
                    />
                  </Pressable>

                  <Pressable
                    onPress={() => void playTrack(item, results)}
                    hitSlop={8}
                    accessibilityLabel={`Play ${item.title}`}
                  >
                    {active && isPlaying ? (
                      <Pause size={18} color={COLORS.pink} fill={COLORS.pink} />
                    ) : (
                      <Play size={18} color="rgba(255,255,255,0.65)" fill="rgba(255,255,255,0.65)" />
                    )}
                  </Pressable>
                </View>
              );
            }}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 10 },
  heading: { color: '#fff', fontSize: 26, fontWeight: '900', marginBottom: 14 },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.lg,
    paddingHorizontal: 14,
    height: 48,
    marginBottom: 14,
  },
  input: { flex: 1, color: '#fff', fontSize: 14 },
  listContent: { paddingBottom: 150 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 14,
    marginBottom: 4,
  },
  rowTap: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  heartBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowActive: { backgroundColor: 'rgba(236,72,153,0.12)' },
  art: { width: 48, height: 48 },
  meta: { flex: 1, minWidth: 0 },
  title: { color: '#fff', fontSize: 14, fontWeight: '700' },
  artist: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
  emptyText: { color: COLORS.textDim, textAlign: 'center', marginTop: 40, fontSize: 13 },
  errorText: { color: '#fca5a5', textAlign: 'center', marginTop: 24, fontSize: 13 },
});

import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  FlatList,
  Pressable,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Play, Pause, Sparkles, Disc, User } from 'lucide-react-native';
import { fetchCategory, fetchFeaturedSections } from '@/lib/apiClient';
import { useAuth } from '@/context/AuthContext';
import { usePlayer } from '@/context/PlayerContext';
import { CoverImage } from '@/components/CoverImage';
import { TrackCard } from '@/components/TrackCard';
import { COLORS, RADII } from '@/theme/colors';
import type { FeaturedSection, SargamTrack } from '@/types/music';

const QUICK_VIBES = ['AUR', 'Arijit Singh', 'Bollywood Hits', 'Lo-Fi Chill', 'Punjabi Vibes', 'Classical'];

export default function HomeScreen() {
  const router = useRouter();
  const { user, profile } = useAuth();
  const { currentTrack, isPlaying, playTrack } = usePlayer();

  const [trending, setTrending] = useState<SargamTrack[]>([]);
  const [charts, setCharts] = useState<SargamTrack[]>([]);
  const [recommended, setRecommended] = useState<SargamTrack[]>([]);
  const [sections, setSections] = useState<FeaturedSection[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadFeeds = useCallback(async () => {
    try {
      const [trendRes, chartsRes, recRes, secRes] = await Promise.all([
        fetchCategory('trending', 0, 18),
        fetchCategory('charts', 0, 12),
        fetchCategory('recommended', 0, 18),
        fetchFeaturedSections(),
      ]);
      setTrending(trendRes);
      setCharts(chartsRes);
      setRecommended(recRes);
      setSections(secRes);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadFeeds();
  }, [loadFeeds]);

  const heroTrack = trending[0] || charts[0] || null;
  const isHeroActive = Boolean(heroTrack && currentTrack?.id === heroTrack.id);
  const greetingName =
    profile?.display_name?.split(' ')[0] ||
    user?.displayName?.split(' ')[0] ||
    'Listener';

  const handleOpenSearchVibe = (query: string) => {
    router.push({ pathname: '/(tabs)/search', params: { q: query } });
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void loadFeeds();
            }}
            tintColor={COLORS.pink}
          />
        }
      >
        {/* Brand Header */}
        <View style={styles.header}>
          <View style={styles.brandRow}>
            <LinearGradient
              colors={[COLORS.pink, COLORS.purple, COLORS.cyan]}
              style={styles.logoBox}
            >
              <Disc size={20} color="#fff" />
            </LinearGradient>
            <View>
              <Text style={styles.greeting}>Good Evening, {greetingName}</Text>
              <Text style={styles.brandSub}>SARGAM</Text>
            </View>
          </View>

          <Pressable
            onPress={() => router.push('/(tabs)/profile')}
            style={styles.avatarBtn}
            accessibilityLabel="Open profile"
          >
            {profile?.avatar_url || user?.photoURL ? (
              <CoverImage
                uri={profile?.avatar_url || user?.photoURL}
                style={styles.avatarImg}
                borderRadius={99}
              />
            ) : (
              <User size={18} color="#fff" />
            )}
          </Pressable>
        </View>

        {/* Hybrid Hero Spotlight Banner */}
        <View style={styles.heroCard}>
          {heroTrack?.coverUrl ? (
            <CoverImage
              uri={heroTrack.coverUrl}
              style={styles.heroBgImage}
              borderRadius={24}
            />
          ) : null}
          <LinearGradient
            colors={['rgba(18,14,25,0.92)', 'rgba(18,14,25,0.68)', 'rgba(18,14,25,0.96)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.heroInner}>
            <View style={styles.heroBadge}>
              <Sparkles size={11} color={COLORS.pink} />
              <Text style={styles.heroBadgeText}>TRENDING NOW</Text>
            </View>
            <Text numberOfLines={2} style={styles.heroTitle}>
              {heroTrack?.title || 'Discover Your Sound'}
            </Text>
            <Text numberOfLines={1} style={styles.heroArtist}>
              {heroTrack?.artist || 'Native Android Streaming on Sargam'}
            </Text>
            <View style={styles.heroActions}>
              <Pressable
                onPress={() => heroTrack && void playTrack(heroTrack, trending)}
                disabled={!heroTrack}
                style={({ pressed }) => [
                  styles.playNowBtn,
                  pressed && { opacity: 0.9, transform: [{ scale: 0.97 }] },
                ]}
              >
                <Text style={styles.playNowText}>
                  {isHeroActive && isPlaying ? 'Playing' : 'Play now'}
                </Text>
                <View style={styles.playNowCircle}>
                  {isHeroActive && isPlaying ? (
                    <Pause size={13} color="#fff" fill="#fff" />
                  ) : (
                    <Play size={13} color="#fff" fill="#fff" style={{ marginLeft: 1 }} />
                  )}
                </View>
              </Pressable>
            </View>
          </View>
        </View>

        {/* Quick Vibe Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {QUICK_VIBES.map((chip) => (
            <Pressable
              key={chip}
              onPress={() => handleOpenSearchVibe(chip)}
              style={({ pressed }) => [styles.chip, pressed && { opacity: 0.75 }]}
            >
              <Text style={styles.chipText}>{chip}</Text>
            </Pressable>
          ))}
        </ScrollView>

        {loading ? (
          <View style={styles.loaderWrap}>
            <ActivityIndicator size="large" color={COLORS.pink} />
          </View>
        ) : (
          <>
            {/* Curated / Featured Sections from Supabase */}
            {sections.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Playlist for you</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {sections.map((sec) => (
                    <Pressable
                      key={sec.id}
                      onPress={() =>
                        handleOpenSearchVibe(sec.query_or_playlist_id || sec.title)
                      }
                      style={styles.featuredCard}
                    >
                      <CoverImage
                        uri={sec.banner_url}
                        style={StyleSheet.absoluteFill}
                        borderRadius={20}
                      />
                      <LinearGradient
                        colors={['transparent', 'rgba(9,6,14,0.9)']}
                        style={StyleSheet.absoluteFill}
                      />
                      <View style={styles.featuredMeta}>
                        <Text numberOfLines={1} style={styles.featuredTitle}>
                          {sec.title}
                        </Text>
                        {sec.subtitle ? (
                          <Text numberOfLines={1} style={styles.featuredSub}>
                            {sec.subtitle}
                          </Text>
                        ) : null}
                      </View>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            )}

            {/* Trending Hits Carousel */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Trending Hits</Text>
              <FlatList
                data={trending}
                keyExtractor={(item) => `trend-${item.id}`}
                horizontal
                showsHorizontalScrollIndicator={false}
                renderItem={({ item }) => (
                  <TrackCard
                    track={item}
                    isActive={currentTrack?.id === item.id}
                    isPlaying={isPlaying}
                    onPress={(t) => void playTrack(t, trending)}
                  />
                )}
              />
            </View>

            {/* New Charts List Rows */}
            {charts.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>New Charts</Text>
                <View style={styles.chartBox}>
                  {charts.slice(0, 6).map((song, idx) => {
                    const active = currentTrack?.id === song.id;
                    return (
                      <Pressable
                        key={`chart-${song.id}`}
                        onPress={() => void playTrack(song, charts)}
                        style={({ pressed }) => [
                          styles.chartRow,
                          idx > 0 && styles.chartBorder,
                          active && { backgroundColor: 'rgba(236,72,153,0.1)' },
                          pressed && { opacity: 0.8 },
                        ]}
                      >
                        <Text style={[styles.chartRank, active && { color: COLORS.pink }]}>
                          {idx + 1}
                        </Text>
                        <CoverImage
                          uri={song.coverUrl}
                          style={styles.chartArt}
                          borderRadius={10}
                        />
                        <View style={styles.chartMeta}>
                          <Text
                            numberOfLines={1}
                            style={[styles.chartTitle, active && { color: COLORS.pink }]}
                          >
                            {song.title}
                          </Text>
                          <Text numberOfLines={1} style={styles.chartArtist}>
                            {song.artist}
                          </Text>
                        </View>
                        {active && isPlaying ? (
                          <Pause size={16} color={COLORS.pink} fill={COLORS.pink} />
                        ) : (
                          <Play size={16} color="rgba(255,255,255,0.65)" fill="rgba(255,255,255,0.65)" />
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}

            {/* Recommended Carousel */}
            {recommended.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Recommended For You</Text>
                <FlatList
                  data={recommended}
                  keyExtractor={(item) => `rec-${item.id}`}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  renderItem={({ item }) => (
                    <TrackCard
                      track={item}
                      isActive={currentTrack?.id === item.id}
                      isPlaying={isPlaying}
                      onPress={(t) => void playTrack(t, recommended)}
                    />
                  )}
                />
              </View>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 16, paddingBottom: 150 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    marginBottom: 18,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logoBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  greeting: { color: '#fff', fontSize: 17, fontWeight: '800' },
  brandSub: { color: COLORS.pink, fontSize: 9, fontWeight: '900', letterSpacing: 2 },
  avatarBtn: {
    width: 38,
    height: 38,
    borderRadius: 99,
    backgroundColor: COLORS.purple,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  avatarImg: { width: '100%', height: '100%' },
  heroCard: {
    minHeight: 200,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: '#120e19',
    marginBottom: 16,
  },
  heroBgImage: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.65,
  },
  heroInner: { padding: 20, justifyContent: 'flex-end', flex: 1, gap: 8 },
  heroBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  heroBadgeText: { color: '#fff', fontSize: 9, fontWeight: '900', letterSpacing: 1.4 },
  heroTitle: { color: '#fff', fontSize: 28, fontWeight: '900', lineHeight: 32 },
  heroArtist: { color: COLORS.textMuted, fontSize: 13, fontWeight: '500' },
  heroActions: { flexDirection: 'row', marginTop: 6 },
  playNowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#fff',
    borderRadius: RADII.pill,
    paddingLeft: 18,
    paddingRight: 6,
    paddingVertical: 6,
  },
  playNowText: { color: '#09060e', fontSize: 13, fontWeight: '800' },
  playNowCircle: {
    width: 30,
    height: 30,
    borderRadius: 99,
    backgroundColor: '#09060e',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipRow: { gap: 8, paddingVertical: 6, marginBottom: 18 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  loaderWrap: { paddingVertical: 60, alignItems: 'center' },
  section: { marginBottom: 24 },
  sectionTitle: { color: '#fff', fontSize: 18, fontWeight: '800', marginBottom: 12 },
  featuredCard: {
    width: 220,
    height: 132,
    borderRadius: 20,
    overflow: 'hidden',
    marginRight: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: 'flex-end',
  },
  featuredMeta: { padding: 14 },
  featuredTitle: { color: '#fff', fontSize: 16, fontWeight: '800' },
  featuredSub: { color: COLORS.textMuted, fontSize: 11, marginTop: 2 },
  chartBox: {
    backgroundColor: COLORS.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  chartRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  chartBorder: { borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.05)' },
  chartRank: { width: 18, textAlign: 'center', color: COLORS.textDim, fontSize: 12, fontWeight: '900' },
  chartArt: { width: 44, height: 44 },
  chartMeta: { flex: 1, minWidth: 0 },
  chartTitle: { color: '#fff', fontSize: 13, fontWeight: '700' },
  chartArtist: { color: COLORS.textMuted, fontSize: 11, marginTop: 2 },
});

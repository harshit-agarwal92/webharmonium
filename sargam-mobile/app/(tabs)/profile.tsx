import React from 'react';
import { View, Text, Pressable, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { User, LogIn, LogOut, Clock, Heart, ListMusic, ShieldCheck, Crown } from 'lucide-react-native';
import { useAuth } from '@/context/AuthContext';
import { CoverImage } from '@/components/CoverImage';
import { COLORS, RADII } from '@/theme/colors';

function formatListeningTime(seconds: number): string {
  if (!seconds || seconds <= 0) return '0m';
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  const hrs = seconds / 3600;
  return hrs >= 10 ? `${Math.round(hrs)}h` : `${hrs.toFixed(1)}h`;
}

export default function ProfileScreen() {
  const { user, profile, stats, loading, error, isAdmin, signInWithGoogle, signOut } = useAuth();

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.heading}>Profile</Text>

        {loading ? (
          <View style={styles.loaderWrap}>
            <ActivityIndicator size="large" color={COLORS.pink} />
          </View>
        ) : !user ? (
          <View style={styles.card}>
            <View style={styles.avatarLg}>
              <User size={34} color="#fff" />
            </View>
            <Text style={styles.name}>Guest Listener</Text>
            <Text style={styles.email}>
              Sign in to view your Sargam listening time, liked songs, and playlists.
            </Text>
            {error ? <Text style={styles.errorText}>{error}</Text> : null}
            <Pressable
              onPress={() => void signInWithGoogle()}
              style={styles.primaryBtn}
            >
              <LogIn size={16} color="#fff" />
              <Text style={styles.primaryBtnText}>Sign in with Google</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <View style={styles.card}>
              <View style={styles.avatarLg}>
                {profile?.avatar_url || user.photoURL ? (
                  <CoverImage
                    uri={profile?.avatar_url || user.photoURL}
                    style={styles.avatarImg}
                    borderRadius={99}
                  />
                ) : (
                  <User size={34} color="#fff" />
                )}
              </View>
              <Text style={styles.name}>
                {profile?.display_name || user.displayName || 'Listener'}
              </Text>
              <Text style={styles.email}>{user.email}</Text>

              <View style={styles.badgeRow}>
                <View style={styles.badge}>
                  {profile?.tier === 'premium' ? (
                    <Crown size={12} color={COLORS.amber} />
                  ) : null}
                  <Text style={styles.badgeText}>
                    {(profile?.tier || 'free').toUpperCase()}
                  </Text>
                </View>
                {isAdmin && (
                  <View style={[styles.badge, styles.adminBadge]}>
                    <ShieldCheck size={12} color={COLORS.pink} />
                    <Text style={[styles.badgeText, { color: COLORS.pink }]}>ADMIN</Text>
                  </View>
                )}
              </View>
            </View>

            <View style={styles.statsGrid}>
              <View style={styles.statBox}>
                <Clock size={18} color={COLORS.pink} />
                <Text style={styles.statValue}>
                  {formatListeningTime(stats?.totalListeningSeconds || 0)}
                </Text>
                <Text style={styles.statLabel}>Listening Time</Text>
              </View>
              <View style={styles.statBox}>
                <Heart size={18} color={COLORS.danger} />
                <Text style={styles.statValue}>{stats?.likedCount ?? 0}</Text>
                <Text style={styles.statLabel}>Liked Songs</Text>
              </View>
              <View style={styles.statBox}>
                <ListMusic size={18} color={COLORS.cyan} />
                <Text style={styles.statValue}>{stats?.playlistsCount ?? 0}</Text>
                <Text style={styles.statLabel}>Playlists</Text>
              </View>
            </View>

            <Pressable onPress={() => void signOut()} style={styles.logoutBtn}>
              <LogOut size={16} color="#fca5a5" />
              <Text style={styles.logoutText}>Sign Out</Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, paddingBottom: 150 },
  heading: { color: '#fff', fontSize: 26, fontWeight: '900', marginBottom: 18 },
  loaderWrap: { paddingVertical: 60, alignItems: 'center' },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    marginBottom: 16,
  },
  avatarLg: {
    width: 82,
    height: 82,
    borderRadius: 99,
    backgroundColor: COLORS.purple,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: 14,
    borderWidth: 2,
    borderColor: COLORS.pink,
  },
  avatarImg: { width: '100%', height: '100%' },
  name: { color: '#fff', fontSize: 22, fontWeight: '900' },
  email: { color: COLORS.textMuted, fontSize: 13, marginTop: 4, textAlign: 'center' },
  badgeRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  adminBadge: {
    backgroundColor: 'rgba(236,72,153,0.16)',
    borderColor: 'rgba(236,72,153,0.4)',
  },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  statsGrid: { flexDirection: 'row', gap: 10, marginBottom: 18 },
  statBox: {
    flex: 1,
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 14,
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  statValue: { color: '#fff', fontSize: 20, fontWeight: '900' },
  statLabel: { color: COLORS.textMuted, fontSize: 10, fontWeight: '700' },
  primaryBtn: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.pink,
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: RADII.pill,
  },
  primaryBtnText: { color: '#fff', fontSize: 13, fontWeight: '800' },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(239,68,68,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.3)',
    paddingVertical: 14,
    borderRadius: 16,
  },
  logoutText: { color: '#fca5a5', fontSize: 13, fontWeight: '800' },
  errorText: { color: '#fca5a5', fontSize: 12, marginTop: 10, textAlign: 'center' },
});

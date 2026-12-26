import React from 'react';
import { View, Text, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useProgress } from 'react-native-track-player';
import { LinearGradient } from 'expo-linear-gradient';
import { Play, Pause, SkipForward, AlertCircle } from 'lucide-react-native';
import { usePlayer } from '@/context/PlayerContext';
import { CoverImage } from '@/components/CoverImage';
import { COLORS, RADII } from '@/theme/colors';

function ProgressBar() {
  // Isolated here so 1s progress updates NEVER re-render Home/Search track lists
  const { position, duration } = useProgress(500);
  const ratio = duration > 0 ? Math.min(1, Math.max(0, position / duration)) : 0;

  return (
    <View style={styles.progressTrack}>
      <LinearGradient
        colors={[COLORS.pink, COLORS.purple, COLORS.cyan]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={[styles.progressFill, { width: `${ratio * 100}%` }]}
      />
    </View>
  );
}

export function MiniPlayer() {
  const router = useRouter();
  const {
    currentTrack,
    isPlaying,
    isBuffering,
    playbackError,
    togglePlayPause,
    skipNext,
    clearError,
  } = usePlayer();

  if (!currentTrack && !playbackError) return null;

  return (
    <View style={styles.wrapper}>
      <ProgressBar />
      <View style={styles.row}>
        <Pressable
          onPress={() => router.push('/player' as Href)}
          style={({ pressed }) => [styles.trackTapArea, pressed && { opacity: 0.85 }]}
          accessibilityLabel="Open full-screen player"
        >
          <CoverImage
            uri={currentTrack?.coverUrl}
            style={styles.artwork}
            borderRadius={10}
          />

          <View style={styles.meta}>
            <Text numberOfLines={1} style={styles.title}>
              {currentTrack?.title || 'Playback Notice'}
            </Text>
            {playbackError ? (
              <View style={styles.errRow}>
                <AlertCircle size={12} color="#fca5a5" />
                <Text numberOfLines={1} style={styles.errorText}>
                  {playbackError}
                </Text>
              </View>
            ) : (
              <Text numberOfLines={1} style={styles.artist}>
                {currentTrack?.isPreview
                  ? `${currentTrack.artist} · 30s preview`
                  : currentTrack?.artist || 'Sargam'}
              </Text>
            )}
          </View>
        </Pressable>

        <View style={styles.controls}>
          <Pressable
            onPress={() => {
              if (playbackError) clearError();
              void togglePlayPause();
            }}
            style={styles.playBtn}
            hitSlop={8}
            accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
          >
            {isBuffering ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : isPlaying ? (
              <Pause size={18} color="#fff" fill="#fff" />
            ) : (
              <Play size={18} color="#fff" fill="#fff" style={{ marginLeft: 2 }} />
            )}
          </Pressable>

          <Pressable
            onPress={() => {
              clearError();
              void skipNext();
            }}
            style={styles.iconBtn}
            hitSlop={8}
            accessibilityLabel="Next track"
          >
            <SkipForward size={20} color="#fff" fill="#fff" />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 62, // Sits cleanly above the native tab bar
    height: 68,
    backgroundColor: COLORS.miniPlayer,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderStrong,
    zIndex: 50,
  },
  progressTrack: {
    height: 2,
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  progressFill: {
    height: '100%',
  },
  row: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 12,
  },
  trackTapArea: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  artwork: {
    width: 46,
    height: 46,
  },
  meta: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  artist: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  errRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  errorText: {
    color: '#fca5a5',
    fontSize: 10,
    flex: 1,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  playBtn: {
    width: 38,
    height: 38,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.pink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

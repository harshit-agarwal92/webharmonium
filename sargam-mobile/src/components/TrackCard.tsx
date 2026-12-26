import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Play, Pause } from 'lucide-react-native';
import { CoverImage } from '@/components/CoverImage';
import { COLORS, RADII } from '@/theme/colors';
import type { SargamTrack } from '@/types/music';

interface TrackCardProps {
  track: SargamTrack;
  isActive?: boolean;
  isPlaying?: boolean;
  onPress: (track: SargamTrack) => void;
  width?: number;
}

export const TrackCard = React.memo(function TrackCard({
  track,
  isActive = false,
  isPlaying = false,
  onPress,
  width = 148,
}: TrackCardProps) {
  return (
    <Pressable
      onPress={() => onPress(track)}
      style={({ pressed }) => [
        styles.card,
        { width },
        isActive && styles.cardActive,
        pressed && { opacity: 0.85, transform: [{ scale: 0.97 }] },
      ]}
    >
      <View style={styles.artworkWrap}>
        <CoverImage uri={track.coverUrl} style={styles.artwork} borderRadius={12} />
        {isActive && (
          <View style={styles.playingBadge}>
            {isPlaying ? (
              <Pause size={12} color="#fff" fill="#fff" />
            ) : (
              <Play size={12} color="#fff" fill="#fff" />
            )}
            <Text style={styles.playingText}>{isPlaying ? 'PLAYING' : 'PAUSED'}</Text>
          </View>
        )}
      </View>

      <Text numberOfLines={1} style={[styles.title, isActive && { color: COLORS.pink }]}>
        {track.title}
      </Text>
      <Text numberOfLines={1} style={styles.artist}>
        {track.artist}
      </Text>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.card,
    borderRadius: RADII.xl,
    padding: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    marginRight: 12,
  },
  cardActive: {
    backgroundColor: COLORS.cardActive,
    borderColor: 'rgba(236,72,153,0.6)',
  },
  artworkWrap: {
    width: '100%',
    aspectRatio: 1,
    marginBottom: 8,
    position: 'relative',
  },
  artwork: {
    width: '100%',
    height: '100%',
  },
  playingBadge: {
    position: 'absolute',
    left: 6,
    bottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0,0,0,0.78)',
    borderColor: 'rgba(236,72,153,0.5)',
    borderWidth: 1,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: RADII.pill,
  },
  playingText: {
    color: '#fff',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  title: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
  },
  artist: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
});

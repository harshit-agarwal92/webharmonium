import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  Pressable,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useProgress } from 'react-native-track-player';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ChevronDown,
  ChevronUp,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Repeat1,
  Moon,
  Check,
  X,
  Trash2,
  ListStart,
  Heart,
  AlertCircle,
  ListMusic,
  ListPlus,
} from 'lucide-react-native';
import {
  usePlayer,
  type SleepTimerOption,
} from '@/context/PlayerContext';
import { useFavorites } from '@/context/FavoritesContext';
import { CoverImage } from '@/components/CoverImage';
import { PlaylistPickerModal } from '@/components/PlaylistPickerModal';
import { COLORS, RADII, SPACING } from '@/theme/colors';

const SLEEP_OPTIONS: Array<{ value: SleepTimerOption; label: string }> = [
  { value: 'off', label: 'Off' },
  { value: '15', label: '15 minutes' },
  { value: '30', label: '30 minutes' },
  { value: '60', label: '60 minutes' },
  { value: 'end-of-track', label: 'End of current track' },
];

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function SeekBar({
  fallbackDuration,
  onSeek,
}: {
  fallbackDuration: number;
  onSeek: (seconds: number) => void;
}) {
  const { position, duration } = useProgress(250);
  const [barWidth, setBarWidth] = useState(1);

  const effectiveDuration = duration > 0 ? duration : fallbackDuration;
  const clampedPosition =
    effectiveDuration > 0 ? Math.min(effectiveDuration, Math.max(0, position)) : 0;
  const ratio = effectiveDuration > 0 ? clampedPosition / effectiveDuration : 0;

  const handleLayout = (e: LayoutChangeEvent) => {
    setBarWidth(Math.max(1, e.nativeEvent.layout.width));
  };

  const handleSeekPress = (e: GestureResponderEvent) => {
    if (effectiveDuration <= 0) return;
    const x = Math.min(barWidth, Math.max(0, e.nativeEvent.locationX));
    onSeek((x / barWidth) * effectiveDuration);
  };

  return (
    <View style={styles.seekWrap}>
      <Pressable
        onLayout={handleLayout}
        onPress={handleSeekPress}
        style={styles.seekTouchArea}
        accessibilityLabel="Seek playback position"
      >
        <View style={styles.seekTrack}>
          <LinearGradient
            colors={[COLORS.pink, COLORS.purple, COLORS.cyan]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={[styles.seekFill, { width: `${ratio * 100}%` }]}
          />
          <View style={[styles.seekThumb, { left: `${ratio * 100}%` }]} />
        </View>
      </Pressable>
      <View style={styles.timeRow}>
        <Text style={styles.timeText}>{formatTime(clampedPosition)}</Text>
        <Text style={styles.timeText}>{formatTime(effectiveDuration)}</Text>
      </View>
    </View>
  );
}

export default function FullScreenPlayer() {
  const router = useRouter();
  const {
    currentTrack,
    queue,
    isPlaying,
    isBuffering,
    playbackError,
    isShuffle,
    repeatMode,
    sleepTimer,
    sleepTimerRemainingSec,
    playTrack,
    togglePlayPause,
    skipNext,
    skipPrevious,
    seekTo,
    toggleShuffle,
    cycleRepeatMode,
    setSleepTimerOption,
    removeFromQueue,
    moveQueueItem,
    clearUpcomingQueue,
    playNext,
    clearError,
  } = usePlayer();

  const { isFavorite, toggleFavorite } = useFavorites();
  const [playlistModalVisible, setPlaylistModalVisible] = useState(false);
  const [sleepModalVisible, setSleepModalVisible] = useState(false);

  const liked = isFavorite(currentTrack?.id);

  const upNext = queue.filter((t) => t.id !== currentTrack?.id);
  const repeatLabel =
    repeatMode === 'track' ? 'Repeat: Track' : repeatMode === 'queue' ? 'Repeat: Queue' : 'Repeat: Off';
  const sleepLabel =
    sleepTimer === 'end-of-track'
      ? 'End of track'
      : sleepTimer !== 'off' && sleepTimerRemainingSec !== null
        ? formatTime(sleepTimerRemainingSec)
        : 'Sleep timer';

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <LinearGradient
        colors={['#241335', COLORS.bg, COLORS.bg]}
        style={StyleSheet.absoluteFillObject}
      />

      {/* Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          style={styles.headerIconBtn}
          hitSlop={10}
          accessibilityLabel="Close player"
        >
          <ChevronDown size={26} color={COLORS.text} />
        </Pressable>

        <View style={styles.headerCenter}>
          <Text style={styles.headerKicker}>NOW PLAYING</Text>
          <Text numberOfLines={1} style={styles.headerAlbum}>
            {currentTrack?.album || 'Sargam'}
          </Text>
        </View>

        <View style={styles.headerIconBtn} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {!currentTrack ? (
          <View style={styles.emptyState}>
            <ListMusic size={38} color={COLORS.textDim} />
            <Text style={styles.emptyTitle}>Nothing playing right now</Text>
            <Text style={styles.emptySub}>
              Pick a song from Home, Search, or your Library to start listening.
            </Text>
          </View>
        ) : (
          <>
            {/* Artwork */}
            <View style={styles.artContainer}>
              <CoverImage
                uri={currentTrack.coverUrl}
                style={styles.artwork}
                borderRadius={24}
              />
            </View>

            {/* Title, Artist & Add to Playlist */}
            <View style={styles.metaRow}>
              <View style={styles.metaText}>
                <Text numberOfLines={2} style={styles.title}>
                  {currentTrack.title}
                </Text>
                <Text numberOfLines={1} style={styles.artist}>
                  {currentTrack.artist}
                </Text>
              </View>

              <View style={styles.metaActions}>
                <Pressable
                  onPress={() => void toggleFavorite(currentTrack)}
                  style={styles.playlistBtn}
                  hitSlop={8}
                  accessibilityLabel={liked ? 'Unlike song' : 'Like song'}
                >
                  <Heart
                    size={20}
                    color={liked ? COLORS.pink : COLORS.text}
                    fill={liked ? COLORS.pink : 'transparent'}
                  />
                </Pressable>

                <Pressable
                  onPress={() => setPlaylistModalVisible(true)}
                  style={styles.playlistBtn}
                  hitSlop={8}
                  accessibilityLabel="Add to playlist"
                >
                  <ListPlus size={22} color={COLORS.text} />
                </Pressable>
              </View>
            </View>

            {currentTrack.isPreview ? (
              <View style={styles.previewBadge}>
                <Text style={styles.previewBadgeText}>
                  30s Preview · Full track unavailable from JioSaavn
                </Text>
              </View>
            ) : null}

            {playbackError ? (
              <View style={styles.errorBox}>
                <AlertCircle size={14} color="#fca5a5" />
                <Text style={styles.errorText}>{playbackError}</Text>
              </View>
            ) : null}

            {/* Seekable progress bar */}
            <SeekBar
              fallbackDuration={currentTrack.duration}
              onSeek={(sec) => void seekTo(sec)}
            />

            {/* Primary controls */}
            <View style={styles.controlsRow}>
              <Pressable
                onPress={() => void toggleShuffle()}
                style={[styles.modeBtn, isShuffle && styles.modeBtnActive]}
                hitSlop={8}
                accessibilityLabel={isShuffle ? 'Disable shuffle' : 'Enable shuffle'}
              >
                <Shuffle size={20} color={isShuffle ? COLORS.pink : COLORS.textMuted} />
              </Pressable>

              <Pressable
                onPress={() => {
                  clearError();
                  void skipPrevious();
                }}
                style={styles.secondaryBtn}
                hitSlop={10}
                accessibilityLabel="Previous track"
              >
                <SkipBack size={26} color={COLORS.text} fill={COLORS.text} />
              </Pressable>

              <Pressable
                onPress={() => {
                  if (playbackError) clearError();
                  void togglePlayPause();
                }}
                style={({ pressed }) => [
                  styles.playBtn,
                  pressed && { transform: [{ scale: 0.96 }] },
                ]}
                accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
              >
                {isBuffering ? (
                  <ActivityIndicator size="large" color="#fff" />
                ) : isPlaying ? (
                  <Pause size={30} color="#fff" fill="#fff" />
                ) : (
                  <Play size={30} color="#fff" fill="#fff" style={{ marginLeft: 3 }} />
                )}
              </Pressable>

              <Pressable
                onPress={() => {
                  clearError();
                  void skipNext();
                }}
                style={styles.secondaryBtn}
                hitSlop={10}
                accessibilityLabel="Next track"
              >
                <SkipForward size={26} color={COLORS.text} fill={COLORS.text} />
              </Pressable>

              <Pressable
                onPress={() => void cycleRepeatMode()}
                style={[styles.modeBtn, repeatMode !== 'off' && styles.modeBtnActive]}
                hitSlop={8}
                accessibilityLabel={repeatLabel}
              >
                {repeatMode === 'track' ? (
                  <Repeat1 size={20} color={COLORS.pink} />
                ) : (
                  <Repeat
                    size={20}
                    color={repeatMode === 'queue' ? COLORS.pink : COLORS.textMuted}
                  />
                )}
              </Pressable>
            </View>

            {/* Secondary action pills: Repeat Mode & Sleep Timer */}
            <View style={styles.utilRow}>
              <Pressable
                onPress={() => void cycleRepeatMode()}
                style={[styles.utilPill, repeatMode !== 'off' && styles.utilPillActive]}
              >
                {repeatMode === 'track' ? (
                  <Repeat1 size={14} color={COLORS.pink} />
                ) : (
                  <Repeat
                    size={14}
                    color={repeatMode === 'queue' ? COLORS.pink : COLORS.textMuted}
                  />
                )}
                <Text
                  style={[
                    styles.utilPillText,
                    repeatMode !== 'off' && { color: COLORS.pink },
                  ]}
                >
                  {repeatLabel}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setSleepModalVisible(true)}
                style={[styles.utilPill, sleepTimer !== 'off' && styles.utilPillActive]}
                accessibilityLabel="Open sleep timer"
              >
                <Moon
                  size={14}
                  color={sleepTimer !== 'off' ? COLORS.pink : COLORS.textMuted}
                />
                <Text
                  style={[
                    styles.utilPillText,
                    sleepTimer !== 'off' && { color: COLORS.pink },
                  ]}
                >
                  {sleepLabel}
                </Text>
              </Pressable>
            </View>

            {/* Queue / Up Next */}
            <View style={styles.queueSection}>
              <View style={styles.queueHeader}>
                <View style={styles.queueHeaderLeft}>
                  <ListMusic size={17} color={COLORS.pink} />
                  <Text style={styles.queueTitle}>Up Next ({upNext.length})</Text>
                </View>

                {upNext.length > 0 ? (
                  <Pressable
                    onPress={() => void clearUpcomingQueue()}
                    style={styles.clearQueueBtn}
                    hitSlop={8}
                    accessibilityLabel="Clear upcoming queue"
                  >
                    <Trash2 size={13} color="#fca5a5" />
                    <Text style={styles.clearQueueText}>Clear</Text>
                  </Pressable>
                ) : null}
              </View>

              {upNext.length === 0 ? (
                <Text style={styles.queueEmpty}>
                  No upcoming tracks in the queue yet.
                </Text>
              ) : (
                upNext.map((item, idx) => (
                  <View key={`q-${item.id}`} style={styles.queueRow}>
                    <Pressable
                      onPress={() => void playTrack(item, queue)}
                      style={({ pressed }) => [
                        styles.queueTapArea,
                        pressed && { opacity: 0.8 },
                      ]}
                    >
                      <CoverImage
                        uri={item.coverUrl}
                        style={styles.queueArt}
                        borderRadius={10}
                      />
                      <View style={styles.queueMeta}>
                        <Text numberOfLines={1} style={styles.queueTrackTitle}>
                          {item.title}
                        </Text>
                        <Text numberOfLines={1} style={styles.queueTrackArtist}>
                          {item.artist}
                        </Text>
                      </View>
                    </Pressable>

                    <View style={styles.queueActions}>
                      {idx > 0 ? (
                        <Pressable
                          onPress={() => void playNext(item)}
                          style={styles.qActionBtn}
                          hitSlop={6}
                          accessibilityLabel={`Play ${item.title} next`}
                        >
                          <ListStart size={15} color={COLORS.cyan} />
                        </Pressable>
                      ) : null}

                      <Pressable
                        onPress={() => void moveQueueItem(item.id, 'up')}
                        disabled={idx === 0}
                        style={[styles.qActionBtn, idx === 0 && { opacity: 0.25 }]}
                        hitSlop={6}
                        accessibilityLabel={`Move ${item.title} up`}
                      >
                        <ChevronUp size={16} color={COLORS.textMuted} />
                      </Pressable>

                      <Pressable
                        onPress={() => void moveQueueItem(item.id, 'down')}
                        disabled={idx === upNext.length - 1}
                        style={[
                          styles.qActionBtn,
                          idx === upNext.length - 1 && { opacity: 0.25 },
                        ]}
                        hitSlop={6}
                        accessibilityLabel={`Move ${item.title} down`}
                      >
                        <ChevronDown size={16} color={COLORS.textMuted} />
                      </Pressable>

                      <Pressable
                        onPress={() => void removeFromQueue(item.id)}
                        style={styles.qActionBtn}
                        hitSlop={6}
                        accessibilityLabel={`Remove ${item.title} from queue`}
                      >
                        <Trash2 size={15} color="#fca5a5" />
                      </Pressable>
                    </View>
                  </View>
                ))
              )}
            </View>
          </>
        )}
      </ScrollView>

      <PlaylistPickerModal
        visible={playlistModalVisible}
        track={currentTrack}
        onClose={() => setPlaylistModalVisible(false)}
      />

      {/* Sleep Timer Modal */}
      <Modal
        visible={sleepModalVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setSleepModalVisible(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setSleepModalVisible(false)}
        >
          <Pressable style={styles.sleepSheet} onPress={() => {}}>
            <View style={styles.sleepHeader}>
              <View style={styles.sleepHeaderLeft}>
                <Moon size={18} color={COLORS.pink} />
                <Text style={styles.sleepTitle}>Sleep Timer</Text>
              </View>
              <Pressable
                onPress={() => setSleepModalVisible(false)}
                hitSlop={10}
                accessibilityLabel="Close sleep timer"
              >
                <X size={20} color={COLORS.textMuted} />
              </Pressable>
            </View>

            {SLEEP_OPTIONS.map((opt) => {
              const selected = sleepTimer === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => {
                    setSleepTimerOption(opt.value);
                    setSleepModalVisible(false);
                  }}
                  style={[styles.sleepOption, selected && styles.sleepOptionActive]}
                >
                  <Text
                    style={[
                      styles.sleepOptionText,
                      selected && { color: COLORS.pink, fontWeight: '800' },
                    ]}
                  >
                    {opt.label}
                  </Text>
                  {selected ? <Check size={18} color={COLORS.pink} /> : null}
                </Pressable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
  },
  headerIconBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: SPACING.sm,
  },
  headerKicker: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.4,
  },
  headerAlbum: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
    marginTop: 2,
  },
  scroll: { flex: 1 },
  content: {
    paddingHorizontal: SPACING.xl,
    paddingBottom: 40,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 100,
    gap: 10,
  },
  emptyTitle: { color: COLORS.text, fontSize: 18, fontWeight: '800' },
  emptySub: {
    color: COLORS.textMuted,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  artContainer: {
    alignItems: 'center',
    marginTop: SPACING.md,
    marginBottom: SPACING.xxl,
  },
  artwork: {
    width: 280,
    height: 280,
    maxWidth: '100%',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  metaText: { flex: 1, minWidth: 0 },
  metaActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  playlistBtn: {
    width: 42,
    height: 42,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: '900',
  },
  artist: {
    color: COLORS.textMuted,
    fontSize: 15,
    fontWeight: '600',
    marginTop: 4,
  },
  previewBadge: {
    alignSelf: 'flex-start',
    marginTop: SPACING.sm,
    backgroundColor: 'rgba(245, 158, 11, 0.16)',
    borderColor: 'rgba(245, 158, 11, 0.45)',
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  previewBadgeText: {
    color: '#fcd34d',
    fontSize: 11,
    fontWeight: '700',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderColor: 'rgba(239, 68, 68, 0.35)',
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    marginTop: SPACING.md,
  },
  errorText: { color: '#fca5a5', fontSize: 12, flex: 1 },
  seekWrap: {
    marginTop: SPACING.xl,
  },
  seekTouchArea: {
    paddingVertical: 12,
  },
  seekTrack: {
    height: 4,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(255,255,255,0.16)',
    position: 'relative',
    justifyContent: 'center',
  },
  seekFill: {
    height: '100%',
    borderRadius: RADII.pill,
  },
  seekThumb: {
    position: 'absolute',
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#fff',
    marginLeft: -7,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  timeText: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.xs,
    marginTop: SPACING.lg,
    marginBottom: SPACING.md,
  },
  modeBtn: {
    width: 42,
    height: 42,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeBtnActive: {
    backgroundColor: 'rgba(236, 72, 153, 0.16)',
  },
  secondaryBtn: {
    width: 48,
    height: 48,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playBtn: {
    width: 72,
    height: 72,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.pink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  utilRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginBottom: SPACING.xl,
  },
  utilPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.pill,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  utilPillActive: {
    backgroundColor: 'rgba(236, 72, 153, 0.14)',
    borderColor: 'rgba(236, 72, 153, 0.4)',
  },
  utilPillText: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(9, 6, 14, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  sleepSheet: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.xl,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: SPACING.xl,
  },
  sleepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  sleepHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sleepTitle: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: '800',
  },
  sleepOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: RADII.md,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 8,
  },
  sleepOptionActive: {
    backgroundColor: 'rgba(236, 72, 153, 0.12)',
    borderColor: 'rgba(236, 72, 153, 0.4)',
  },
  sleepOptionText: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '600',
  },
  queueSection: {
    marginTop: SPACING.md,
    paddingTop: SPACING.lg,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  queueHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  queueHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  clearQueueBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
  },
  clearQueueText: {
    color: '#fca5a5',
    fontSize: 11,
    fontWeight: '700',
  },
  queueTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
  },
  queueEmpty: {
    color: COLORS.textDim,
    fontSize: 12,
    paddingVertical: SPACING.sm,
  },
  queueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: RADII.lg,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 8,
  },
  queueTapArea: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  queueActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  qActionBtn: {
    width: 28,
    height: 28,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  queueArt: { width: 44, height: 44 },
  queueMeta: { flex: 1, minWidth: 0 },
  queueTrackTitle: { color: COLORS.text, fontSize: 13, fontWeight: '700' },
  queueTrackArtist: { color: COLORS.textMuted, fontSize: 11, marginTop: 2 },
});

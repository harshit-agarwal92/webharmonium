import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ChevronLeft,
  Play,
  Shuffle,
  Edit3,
  Trash2,
  ListPlus,
  Heart,
  X,
  AlertCircle,
} from 'lucide-react-native';
import { useAuth } from '@/context/AuthContext';
import { usePlayer } from '@/context/PlayerContext';
import { useFavorites } from '@/context/FavoritesContext';
import {
  deletePlaylist,
  fetchMyPlaylists,
  removeTrackFromPlaylist,
  updatePlaylist,
} from '@/lib/apiClient';
import { CoverImage } from '@/components/CoverImage';
import { MultiAddSongsModal } from '@/components/MultiAddSongsModal';
import { COLORS, RADII, SPACING } from '@/theme/colors';
import type { SargamTrack, UserPlaylist } from '@/types/music';

function shuffleCopy<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function PlaylistDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const playlistId = typeof params.id === 'string' ? params.id : '';

  const { user, getIdToken, refreshProfile } = useAuth();
  const { currentTrack, isPlaying, playTrack } = usePlayer();
  const { isFavorite, toggleFavorite } = useFavorites();

  const [playlist, setPlaylist] = useState<UserPlaylist | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busySongId, setBusySongId] = useState<string | null>(null);

  const [renameVisible, setRenameVisible] = useState(false);
  const [renameText, setRenameText] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [multiAddVisible, setMultiAddVisible] = useState(false);

  const loadPlaylist = useCallback(async () => {
    if (!user || !playlistId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) {
        setError('Please sign in to view this playlist.');
        return;
      }
      const list = await fetchMyPlaylists(token);
      const found = list.find((pl) => pl.id === playlistId) || null;
      if (!found) {
        setError('Playlist not found or you do not have access.');
      }
      setPlaylist(found);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load playlist.');
    } finally {
      setLoading(false);
    }
  }, [user, playlistId, getIdToken]);

  useEffect(() => {
    void loadPlaylist();
  }, [loadPlaylist]);

  const existingIds = useMemo(
    () => new Set((playlist?.songs || []).map((s) => s.id)),
    [playlist]
  );

  const handlePlayAll = () => {
    if (!playlist || playlist.songs.length === 0) return;
    void playTrack(playlist.songs[0], playlist.songs);
  };

  const handleShufflePlay = () => {
    if (!playlist || playlist.songs.length === 0) return;
    const shuffled = shuffleCopy(playlist.songs);
    void playTrack(shuffled[0], shuffled);
  };

  const handleRenameSubmit = async () => {
    const trimmed = renameText.trim();
    if (!trimmed || !playlist || renaming) return;
    setRenaming(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) {
        setError('Session expired. Please sign in again.');
        return;
      }
      const updated = await updatePlaylist(token, playlist.id, { name: trimmed });
      setPlaylist((prev) => (prev ? { ...prev, name: updated.name } : prev));
      setRenameVisible(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not rename playlist.');
    } finally {
      setRenaming(false);
    }
  };

  const handleDeletePlaylist = () => {
    if (!playlist || deleting) return;
    Alert.alert(
      'Delete Playlist',
      `Are you sure you want to delete "${playlist.name}"? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setDeleting(true);
              try {
                const token = await getIdToken();
                if (!token) {
                  setError('Session expired. Please sign in again.');
                  return;
                }
                await deletePlaylist(token, playlist.id);
                void refreshProfile();
                router.back();
              } catch (err) {
                setError(
                  err instanceof Error ? err.message : 'Could not delete playlist.'
                );
              } finally {
                setDeleting(false);
              }
            })();
          },
        },
      ]
    );
  };

  const handleRemoveSong = async (song: SargamTrack) => {
    if (!playlist || busySongId) return;
    setBusySongId(song.id);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) {
        setError('Session expired. Please sign in again.');
        return;
      }
      await removeTrackFromPlaylist(token, playlist.id, song.id);
      setPlaylist((prev) =>
        prev
          ? { ...prev, songs: prev.songs.filter((s) => s.id !== song.id) }
          : prev
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not remove song from playlist.'
      );
    } finally {
      setBusySongId(null);
    }
  };

  const coverUri = playlist?.cover_url || playlist?.songs[0]?.coverUrl || '';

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
        <Text numberOfLines={1} style={styles.headerTitle}>
          Playlist
        </Text>
        <View style={styles.iconBtn} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.pink} />
        </View>
      ) : !playlist ? (
        <View style={styles.center}>
          <AlertCircle size={32} color="#fca5a5" />
          <Text style={styles.errorText}>{error || 'Playlist not found.'}</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          {/* Hero / Metadata */}
          <View style={styles.hero}>
            <CoverImage uri={coverUri} style={styles.cover} borderRadius={20} />
            <Text style={styles.title}>{playlist.name}</Text>
            {playlist.description ? (
              <Text style={styles.desc}>{playlist.description}</Text>
            ) : null}
            <Text style={styles.count}>
              {playlist.songs.length}{' '}
              {playlist.songs.length === 1 ? 'track' : 'tracks'}
              {playlist.is_curated ? ' · Curated' : ''}
            </Text>

            {/* Play All & Shuffle Play */}
            <View style={styles.playRow}>
              <Pressable
                onPress={handlePlayAll}
                disabled={playlist.songs.length === 0}
                style={[
                  styles.playAllBtn,
                  playlist.songs.length === 0 && { opacity: 0.45 },
                ]}
              >
                <Play size={16} color="#fff" fill="#fff" />
                <Text style={styles.playAllText}>Play All</Text>
              </Pressable>

              <Pressable
                onPress={handleShufflePlay}
                disabled={playlist.songs.length === 0}
                style={[
                  styles.shuffleBtn,
                  playlist.songs.length === 0 && { opacity: 0.45 },
                ]}
              >
                <Shuffle size={15} color={COLORS.text} />
                <Text style={styles.shuffleText}>Shuffle</Text>
              </Pressable>
            </View>

            {/* Management row */}
            <View style={styles.manageRow}>
              <Pressable
                onPress={() => setMultiAddVisible(true)}
                style={styles.managePill}
              >
                <ListPlus size={14} color={COLORS.pink} />
                <Text style={styles.manageText}>Add Songs</Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  setRenameText(playlist.name);
                  setRenameVisible(true);
                }}
                style={styles.managePill}
              >
                <Edit3 size={14} color={COLORS.text} />
                <Text style={styles.manageText}>Rename</Text>
              </Pressable>

              <Pressable
                onPress={handleDeletePlaylist}
                disabled={deleting}
                style={[styles.managePill, styles.deletePill]}
              >
                <Trash2 size={14} color="#fca5a5" />
                <Text style={[styles.manageText, { color: '#fca5a5' }]}>
                  {deleting ? 'Deleting...' : 'Delete'}
                </Text>
              </Pressable>
            </View>
          </View>

          {error ? (
            <View style={styles.errorBanner}>
              <AlertCircle size={14} color="#fca5a5" />
              <Text style={styles.errorBannerText}>{error}</Text>
            </View>
          ) : null}

          {/* Track list */}
          {playlist.songs.length === 0 ? (
            <View style={styles.emptyWrap}>
              <Text style={styles.emptyText}>
                This playlist is empty. Tap "Add Songs" above to add tracks.
              </Text>
            </View>
          ) : (
            playlist.songs.map((song) => {
              const active = currentTrack?.id === song.id;
              const liked = isFavorite(song.id);
              const removing = busySongId === song.id;

              return (
                <View
                  key={`pl-song-${song.id}`}
                  style={[styles.songRow, active && styles.songRowActive]}
                >
                  <Pressable
                    onPress={() => void playTrack(song, playlist.songs)}
                    style={styles.songTap}
                  >
                    <CoverImage
                      uri={song.coverUrl}
                      style={styles.songArt}
                      borderRadius={10}
                    />
                    <View style={styles.songMeta}>
                      <Text
                        numberOfLines={1}
                        style={[styles.songTitle, active && { color: COLORS.pink }]}
                      >
                        {song.title}
                      </Text>
                      <Text numberOfLines={1} style={styles.songArtist}>
                        {song.artist}
                      </Text>
                    </View>
                  </Pressable>

                  <Pressable
                    onPress={() => void toggleFavorite(song)}
                    style={styles.rowAction}
                    hitSlop={6}
                    accessibilityLabel={liked ? 'Unlike song' : 'Like song'}
                  >
                    <Heart
                      size={16}
                      color={liked ? COLORS.pink : COLORS.textMuted}
                      fill={liked ? COLORS.pink : 'transparent'}
                    />
                  </Pressable>

                  <Pressable
                    onPress={() => void handleRemoveSong(song)}
                    disabled={removing}
                    style={styles.rowAction}
                    hitSlop={6}
                    accessibilityLabel={`Remove ${song.title} from playlist`}
                  >
                    {removing ? (
                      <ActivityIndicator size="small" color={COLORS.pink} />
                    ) : (
                      <Trash2 size={15} color="#fca5a5" />
                    )}
                  </Pressable>
                </View>
              );
            })
          )}
        </ScrollView>
      )}

      {/* Rename Playlist Modal */}
      <Modal
        visible={renameVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setRenameVisible(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setRenameVisible(false)}
        >
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Rename Playlist</Text>
              <Pressable onPress={() => setRenameVisible(false)} hitSlop={8}>
                <X size={18} color={COLORS.textMuted} />
              </Pressable>
            </View>

            <TextInput
              value={renameText}
              onChangeText={setRenameText}
              placeholder="Playlist name"
              placeholderTextColor={COLORS.textDim}
              maxLength={120}
              style={styles.modalInput}
              autoFocus
            />

            <View style={styles.modalActions}>
              <Pressable
                onPress={() => setRenameVisible(false)}
                style={styles.modalCancel}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={() => void handleRenameSubmit()}
                disabled={!renameText.trim() || renaming}
                style={[
                  styles.modalSave,
                  (!renameText.trim() || renaming) && { opacity: 0.5 },
                ]}
              >
                {renaming ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.modalSaveText}>Save</Text>
                )}
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Add Multiple Songs Modal */}
      {playlist ? (
        <MultiAddSongsModal
          visible={multiAddVisible}
          playlistId={playlist.id}
          playlistName={playlist.name}
          existingTrackIds={existingIds}
          onClose={() => setMultiAddVisible(false)}
          onAdded={(added) => {
            setPlaylist((prev) =>
              prev
                ? {
                    ...prev,
                    songs: [
                      ...prev.songs,
                      ...added.filter(
                        (a) => !prev.songs.some((existing) => existing.id === a.id)
                      ),
                    ],
                  }
                : prev
            );
          }}
        />
      ) : null}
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
  headerTitle: { color: COLORS.text, fontSize: 15, fontWeight: '800' },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: 24,
  },
  errorText: { color: '#fca5a5', fontSize: 13, textAlign: 'center' },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 16, paddingBottom: 140 },
  hero: { alignItems: 'center', marginBottom: 22 },
  cover: { width: 176, height: 176, marginBottom: 16 },
  title: { color: COLORS.text, fontSize: 22, fontWeight: '900', textAlign: 'center' },
  desc: {
    color: COLORS.textMuted,
    fontSize: 12,
    textAlign: 'center',
    marginTop: 4,
  },
  count: { color: COLORS.textDim, fontSize: 12, marginTop: 6, fontWeight: '700' },
  playRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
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
  manageRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginTop: 14,
  },
  managePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.pill,
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  deletePill: {
    borderColor: 'rgba(239, 68, 68, 0.35)',
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
  },
  manageText: { color: COLORS.text, fontSize: 12, fontWeight: '700' },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderColor: 'rgba(239, 68, 68, 0.35)',
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 10,
    marginBottom: 14,
  },
  errorBannerText: { color: '#fca5a5', fontSize: 12, flex: 1 },
  emptyWrap: { paddingVertical: 30, alignItems: 'center' },
  emptyText: { color: COLORS.textDim, fontSize: 13, textAlign: 'center' },
  songRow: {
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
  songRowActive: {
    backgroundColor: COLORS.cardActive,
    borderColor: 'rgba(236, 72, 153, 0.5)',
  },
  songTap: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  songArt: { width: 44, height: 44 },
  songMeta: { flex: 1, minWidth: 0 },
  songTitle: { color: COLORS.text, fontSize: 13, fontWeight: '700' },
  songArtist: { color: COLORS.textMuted, fontSize: 11, marginTop: 2 },
  rowAction: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(9, 6, 14, 0.8)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.xl,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: { color: COLORS.text, fontSize: 17, fontWeight: '800' },
  modalInput: {
    height: 44,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    color: COLORS.text,
    fontSize: 14,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 16,
  },
  modalCancel: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: RADII.pill,
  },
  modalCancelText: { color: COLORS.textMuted, fontSize: 13, fontWeight: '700' },
  modalSave: {
    backgroundColor: COLORS.pink,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: RADII.pill,
  },
  modalSaveText: { color: '#fff', fontSize: 13, fontWeight: '800' },
});

import React, { useEffect, useState, useCallback } from 'react';
import {
  Modal,
  View,
  Text,
  Pressable,
  TextInput,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { ListPlus, Plus, X, Check, AlertCircle, Lock } from 'lucide-react-native';
import { useAuth } from '@/context/AuthContext';
import {
  addTrackToPlaylist,
  createPlaylist,
  fetchMyPlaylists,
} from '@/lib/apiClient';
import { CoverImage } from '@/components/CoverImage';
import { COLORS, RADII, SPACING } from '@/theme/colors';
import type { SargamTrack, UserPlaylist } from '@/types/music';

interface PlaylistPickerModalProps {
  visible: boolean;
  track: SargamTrack | null;
  onClose: () => void;
}

export function PlaylistPickerModal({
  visible,
  track,
  onClose,
}: PlaylistPickerModalProps) {
  const { user, getIdToken, signInWithGoogle, error: authError } = useAuth();

  const [playlists, setPlaylists] = useState<UserPlaylist[]>([]);
  const [loading, setLoading] = useState(false);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'info' | 'error';
    text: string;
  } | null>(null);

  const loadPlaylists = useCallback(async () => {
    if (!user) {
      setPlaylists([]);
      return;
    }
    setLoading(true);
    try {
      const token = await getIdToken();
      if (!token) {
        setFeedback({ type: 'error', text: 'Please sign in again to load playlists.' });
        return;
      }
      const list = await fetchMyPlaylists(token);
      setPlaylists(list);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to load playlists.',
      });
    } finally {
      setLoading(false);
    }
  }, [user, getIdToken]);

  useEffect(() => {
    if (visible) {
      setFeedback(null);
      setNewName('');
      void loadPlaylists();
    }
  }, [visible, loadPlaylists]);

  const handleAddToPlaylist = async (playlist: UserPlaylist) => {
    if (!track || submittingId || creating) return;
    setFeedback(null);
    setSubmittingId(playlist.id);

    try {
      const token = await getIdToken();
      if (!token) {
        setFeedback({ type: 'error', text: 'Please sign in to edit playlists.' });
        return;
      }
      const result = await addTrackToPlaylist(token, playlist.id, track);
      if (result.duplicate) {
        setFeedback({
          type: 'info',
          text: `"${track.title}" is already in "${playlist.name}".`,
        });
      } else {
        setFeedback({
          type: 'success',
          text: `Added "${track.title}" to "${playlist.name}".`,
        });
        setPlaylists((prev) =>
          prev.map((pl) =>
            pl.id === playlist.id && !pl.songs.some((s) => s.id === track.id)
              ? { ...pl, songs: [...pl.songs, track] }
              : pl
          )
        );
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not add song to playlist.',
      });
    } finally {
      setSubmittingId(null);
    }
  };

  const handleCreateAndAdd = async () => {
    const trimmed = newName.trim();
    if (!trimmed || !track || creating || submittingId) return;

    setFeedback(null);
    setCreating(true);
    try {
      const token = await getIdToken();
      if (!token) {
        setFeedback({ type: 'error', text: 'Please sign in to create a playlist.' });
        return;
      }
      const created = await createPlaylist(token, {
        name: trimmed,
        cover_url: track.coverUrl || undefined,
      });
      await addTrackToPlaylist(token, created.id, track);
      setPlaylists((prev) => [{ ...created, songs: [track] }, ...prev]);
      setNewName('');
      setFeedback({
        type: 'success',
        text: `Created "${created.name}" and added "${track.title}".`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not create playlist.',
      });
    } finally {
      setCreating(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <ListPlus size={20} color={COLORS.pink} />
              <Text style={styles.headerTitle}>Add to Playlist</Text>
            </View>
            <Pressable
              onPress={onClose}
              style={styles.closeBtn}
              hitSlop={10}
              accessibilityLabel="Close playlist picker"
            >
              <X size={20} color={COLORS.textMuted} />
            </Pressable>
          </View>

          {track ? (
            <View style={styles.trackBanner}>
              <CoverImage uri={track.coverUrl} style={styles.trackArt} borderRadius={8} />
              <View style={styles.trackMeta}>
                <Text numberOfLines={1} style={styles.trackTitle}>
                  {track.title}
                </Text>
                <Text numberOfLines={1} style={styles.trackArtist}>
                  {track.artist}
                </Text>
              </View>
            </View>
          ) : null}

          {!user ? (
            <View style={styles.guestWrap}>
              <Lock size={28} color={COLORS.pink} />
              <Text style={styles.guestTitle}>Sign in to manage playlists</Text>
              <Text style={styles.guestSub}>
                Log in with Google to create playlists and save songs across web and Android.
              </Text>
              {authError ? (
                <Text style={styles.authError}>{authError}</Text>
              ) : null}
              <Pressable
                onPress={() => void signInWithGoogle()}
                style={styles.signInBtn}
              >
                <Text style={styles.signInText}>Sign in with Google</Text>
              </Pressable>
            </View>
          ) : (
            <>
              {/* Create new playlist inline */}
              <View style={styles.createRow}>
                <TextInput
                  value={newName}
                  onChangeText={setNewName}
                  placeholder="New playlist name..."
                  placeholderTextColor={COLORS.textDim}
                  style={styles.input}
                  maxLength={120}
                  returnKeyType="done"
                  onSubmitEditing={() => void handleCreateAndAdd()}
                />
                <Pressable
                  onPress={() => void handleCreateAndAdd()}
                  disabled={!newName.trim() || creating || Boolean(submittingId)}
                  style={[
                    styles.createBtn,
                    (!newName.trim() || creating) && { opacity: 0.5 },
                  ]}
                  accessibilityLabel="Create playlist and add song"
                >
                  {creating ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <>
                      <Plus size={16} color="#fff" />
                      <Text style={styles.createBtnText}>Create</Text>
                    </>
                  )}
                </Pressable>
              </View>

              {feedback ? (
                <View
                  style={[
                    styles.feedbackBox,
                    feedback.type === 'success' && styles.feedbackSuccess,
                    feedback.type === 'info' && styles.feedbackInfo,
                    feedback.type === 'error' && styles.feedbackError,
                  ]}
                >
                  {feedback.type === 'success' ? (
                    <Check size={14} color="#6ee7b7" />
                  ) : (
                    <AlertCircle
                      size={14}
                      color={feedback.type === 'info' ? '#fcd34d' : '#fca5a5'}
                    />
                  )}
                  <Text
                    style={[
                      styles.feedbackText,
                      feedback.type === 'success' && { color: '#a7f3d0' },
                      feedback.type === 'info' && { color: '#fde68a' },
                      feedback.type === 'error' && { color: '#fca5a5' },
                    ]}
                  >
                    {feedback.text}
                  </Text>
                </View>
              ) : null}

              {/* Existing playlists */}
              <ScrollView
                style={styles.list}
                contentContainerStyle={styles.listContent}
                showsVerticalScrollIndicator={false}
              >
                {loading ? (
                  <View style={styles.loadingWrap}>
                    <ActivityIndicator size="small" color={COLORS.pink} />
                  </View>
                ) : playlists.length === 0 ? (
                  <Text style={styles.emptyText}>
                    No playlists yet. Create one above to save this song.
                  </Text>
                ) : (
                  playlists.map((pl) => {
                    const alreadyIn = Boolean(
                      track && pl.songs.some((s) => s.id === track.id)
                    );
                    const isBusy = submittingId === pl.id;

                    return (
                      <Pressable
                        key={pl.id}
                        onPress={() => void handleAddToPlaylist(pl)}
                        disabled={Boolean(submittingId) || creating}
                        style={({ pressed }) => [
                          styles.playlistRow,
                          pressed && { opacity: 0.8 },
                        ]}
                      >
                        <CoverImage
                          uri={pl.cover_url || pl.songs[0]?.coverUrl}
                          style={styles.plArt}
                          borderRadius={10}
                        />
                        <View style={styles.plMeta}>
                          <Text numberOfLines={1} style={styles.plName}>
                            {pl.name}
                          </Text>
                          <Text numberOfLines={1} style={styles.plSub}>
                            {pl.songs.length} {pl.songs.length === 1 ? 'track' : 'tracks'}
                            {pl.is_curated ? ' · Curated' : ''}
                          </Text>
                        </View>
                        {isBusy ? (
                          <ActivityIndicator size="small" color={COLORS.pink} />
                        ) : alreadyIn ? (
                          <Check size={18} color={COLORS.emerald} />
                        ) : (
                          <Plus size={18} color={COLORS.textMuted} />
                        )}
                      </Pressable>
                    );
                  })
                )}
              </ScrollView>
            </>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(9, 6, 14, 0.78)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: RADII.xxl,
    borderTopRightRadius: RADII.xxl,
    borderTopWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.lg,
    paddingBottom: 32,
    maxHeight: '78%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '800',
  },
  closeBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    padding: 8,
    marginBottom: SPACING.md,
  },
  trackArt: { width: 38, height: 38 },
  trackMeta: { flex: 1, minWidth: 0 },
  trackTitle: { color: COLORS.text, fontSize: 13, fontWeight: '700' },
  trackArtist: { color: COLORS.textMuted, fontSize: 11, marginTop: 1 },
  guestWrap: {
    alignItems: 'center',
    paddingVertical: SPACING.xxl,
    gap: 10,
  },
  guestTitle: { color: COLORS.text, fontSize: 16, fontWeight: '800' },
  guestSub: {
    color: COLORS.textMuted,
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
  },
  authError: { color: '#fca5a5', fontSize: 12, textAlign: 'center' },
  signInBtn: {
    marginTop: 6,
    backgroundColor: COLORS.pink,
    borderRadius: RADII.pill,
    paddingHorizontal: 22,
    paddingVertical: 11,
  },
  signInText: { color: '#fff', fontSize: 13, fontWeight: '800' },
  createRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: SPACING.md,
  },
  input: {
    flex: 1,
    height: 42,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.md,
    color: COLORS.text,
    fontSize: 13,
  },
  createBtn: {
    height: 42,
    paddingHorizontal: 14,
    borderRadius: RADII.md,
    backgroundColor: COLORS.pink,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  createBtnText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '800',
  },
  feedbackBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: RADII.md,
    borderWidth: 1,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    marginBottom: SPACING.md,
  },
  feedbackSuccess: {
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    borderColor: 'rgba(16, 185, 129, 0.35)',
  },
  feedbackInfo: {
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    borderColor: 'rgba(245, 158, 11, 0.35)',
  },
  feedbackError: {
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderColor: 'rgba(239, 68, 68, 0.35)',
  },
  feedbackText: { fontSize: 12, flex: 1 },
  list: { flexGrow: 0 },
  listContent: { paddingBottom: SPACING.sm },
  loadingWrap: { paddingVertical: SPACING.xl, alignItems: 'center' },
  emptyText: {
    color: COLORS.textDim,
    fontSize: 12,
    textAlign: 'center',
    paddingVertical: SPACING.lg,
  },
  playlistRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.lg,
    paddingVertical: 9,
    paddingHorizontal: 10,
    marginBottom: 8,
  },
  plArt: { width: 42, height: 42 },
  plMeta: { flex: 1, minWidth: 0 },
  plName: { color: COLORS.text, fontSize: 14, fontWeight: '700' },
  plSub: { color: COLORS.textMuted, fontSize: 11, marginTop: 2 },
});

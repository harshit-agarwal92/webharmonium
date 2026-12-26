import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  Pressable,
  FlatList,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { Search, X, Check, AlertCircle, ListPlus } from 'lucide-react-native';
import { useAuth } from '@/context/AuthContext';
import { addTrackToPlaylist, searchSongs } from '@/lib/apiClient';
import { CoverImage } from '@/components/CoverImage';
import { COLORS, RADII, SPACING } from '@/theme/colors';
import type { SargamTrack } from '@/types/music';

interface MultiAddSongsModalProps {
  visible: boolean;
  playlistId: string;
  playlistName: string;
  existingTrackIds: Set<string>;
  onClose: () => void;
  onAdded: (addedTracks: SargamTrack[]) => void;
}

export function MultiAddSongsModal({
  visible,
  playlistId,
  playlistName,
  existingTrackIds,
  onClose,
  onAdded,
}: MultiAddSongsModalProps) {
  const { getIdToken } = useAuth();

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SargamTrack[]>([]);
  const [selectedMap, setSelectedMap] = useState<Map<string, SargamTrack>>(new Map());
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'info' | 'error';
    text: string;
  } | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (visible) {
      setQuery('');
      setResults([]);
      setSelectedMap(new Map());
      setFeedback(null);
    } else {
      abortRef.current?.abort();
    }
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      abortRef.current?.abort();
      setResults([]);
      setLoading(false);
      return;
    }

    const timer = setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setLoading(true);
      setFeedback(null);

      try {
        const res = await searchSongs(trimmed, controller.signal);
        if (!controller.signal.aborted) {
          setResults(res.results);
        }
      } catch (err) {
        if ((err as Error)?.name !== 'AbortError' && !controller.signal.aborted) {
          setFeedback({ type: 'error', text: 'Could not search songs right now.' });
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [query, visible]);

  const toggleTrack = (track: SargamTrack) => {
    if (existingTrackIds.has(track.id) || submitting) return;
    setSelectedMap((prev) => {
      const next = new Map(prev);
      if (next.has(track.id)) {
        next.delete(track.id);
      } else {
        next.set(track.id, track);
      }
      return next;
    });
  };

  const handleAddSelected = async () => {
    const selected = Array.from(selectedMap.values());
    if (selected.length === 0 || submitting) return;

    setSubmitting(true);
    setFeedback(null);

    try {
      const token = await getIdToken();
      if (!token) {
        setFeedback({ type: 'error', text: 'Please sign in to edit this playlist.' });
        return;
      }

      const added: SargamTrack[] = [];
      let duplicates = 0;
      let failed = 0;

      for (const track of selected) {
        if (existingTrackIds.has(track.id)) {
          duplicates += 1;
          continue;
        }
        try {
          const res = await addTrackToPlaylist(token, playlistId, track);
          if (res.duplicate) {
            duplicates += 1;
          } else if (res.success) {
            added.push(track);
          } else {
            failed += 1;
          }
        } catch {
          failed += 1;
        }
      }

      if (added.length > 0) {
        onAdded(added);
      }

      const parts: string[] = [];
      if (added.length > 0) parts.push(`Added ${added.length}`);
      if (duplicates > 0) parts.push(`${duplicates} already in playlist`);
      if (failed > 0) parts.push(`${failed} failed`);

      setFeedback({
        type: failed > 0 && added.length === 0 ? 'error' : added.length > 0 ? 'success' : 'info',
        text: parts.join(' · ') || 'No songs were added.',
      });
      setSelectedMap(new Map());
    } finally {
      setSubmitting(false);
    }
  };

  const selectedCount = selectedMap.size;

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
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <ListPlus size={20} color={COLORS.pink} />
              <Text numberOfLines={1} style={styles.headerTitle}>
                Add Songs to {playlistName}
              </Text>
            </View>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close">
              <X size={20} color={COLORS.textMuted} />
            </Pressable>
          </View>

          <View style={styles.searchWrap}>
            <Search size={16} color={COLORS.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search songs to add..."
              placeholderTextColor={COLORS.textDim}
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.input}
            />
            {loading ? (
              <ActivityIndicator size="small" color={COLORS.pink} />
            ) : query.length > 0 ? (
              <Pressable onPress={() => setQuery('')} hitSlop={8}>
                <X size={16} color={COLORS.textMuted} />
              </Pressable>
            ) : null}
          </View>

          {feedback ? (
            <View
              style={[
                styles.feedbackBox,
                feedback.type === 'success' && styles.fbSuccess,
                feedback.type === 'info' && styles.fbInfo,
                feedback.type === 'error' && styles.fbError,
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
                  styles.fbText,
                  feedback.type === 'success' && { color: '#a7f3d0' },
                  feedback.type === 'info' && { color: '#fde68a' },
                  feedback.type === 'error' && { color: '#fca5a5' },
                ]}
              >
                {feedback.text}
              </Text>
            </View>
          ) : null}

          <FlatList
            data={results}
            keyExtractor={(item) => `ma-${item.id}`}
            style={styles.list}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              !loading ? (
                <Text style={styles.emptyText}>
                  {query.trim().length < 2
                    ? 'Search by song name or artist to select multiple tracks.'
                    : `No songs found for "${query.trim()}".`}
                </Text>
              ) : null
            }
            renderItem={({ item }) => {
              const alreadyIn = existingTrackIds.has(item.id);
              const selected = selectedMap.has(item.id);
              return (
                <Pressable
                  onPress={() => toggleTrack(item)}
                  disabled={alreadyIn || submitting}
                  style={[
                    styles.row,
                    selected && styles.rowSelected,
                    alreadyIn && { opacity: 0.55 },
                  ]}
                >
                  <CoverImage uri={item.coverUrl} style={styles.art} borderRadius={8} />
                  <View style={styles.meta}>
                    <Text numberOfLines={1} style={styles.title}>
                      {item.title}
                    </Text>
                    <Text numberOfLines={1} style={styles.artist}>
                      {alreadyIn ? `${item.artist} · Added` : item.artist}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.checkbox,
                      (selected || alreadyIn) && styles.checkboxChecked,
                      alreadyIn && { backgroundColor: COLORS.emerald, borderColor: COLORS.emerald },
                    ]}
                  >
                    {selected || alreadyIn ? (
                      <Check size={13} color="#fff" />
                    ) : null}
                  </View>
                </Pressable>
              );
            }}
          />

          <Pressable
            onPress={() => void handleAddSelected()}
            disabled={selectedCount === 0 || submitting}
            style={[
              styles.submitBtn,
              (selectedCount === 0 || submitting) && { opacity: 0.5 },
            ]}
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={styles.submitText}>
                {selectedCount > 0
                  ? `Add ${selectedCount} ${selectedCount === 1 ? 'Song' : 'Songs'}`
                  : 'Select songs to add'}
              </Text>
            )}
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(9, 6, 14, 0.8)',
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
    paddingBottom: 28,
    maxHeight: '84%',
    minHeight: '55%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
    gap: 10,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  headerTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
    flex: 1,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.md,
    height: 44,
    marginBottom: SPACING.md,
  },
  input: {
    flex: 1,
    color: COLORS.text,
    fontSize: 13,
  },
  feedbackBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: RADII.md,
    borderWidth: 1,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  fbSuccess: {
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    borderColor: 'rgba(16, 185, 129, 0.35)',
  },
  fbInfo: {
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    borderColor: 'rgba(245, 158, 11, 0.35)',
  },
  fbError: {
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderColor: 'rgba(239, 68, 68, 0.35)',
  },
  fbText: { fontSize: 12, flex: 1 },
  list: { flex: 1 },
  emptyText: {
    color: COLORS.textDim,
    fontSize: 12,
    textAlign: 'center',
    paddingVertical: 30,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: RADII.md,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 8,
  },
  rowSelected: {
    borderColor: 'rgba(236, 72, 153, 0.55)',
    backgroundColor: COLORS.cardActive,
  },
  art: { width: 42, height: 42 },
  meta: { flex: 1, minWidth: 0 },
  title: { color: COLORS.text, fontSize: 13, fontWeight: '700' },
  artist: { color: COLORS.textMuted, fontSize: 11, marginTop: 2 },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: COLORS.pink,
    borderColor: COLORS.pink,
  },
  submitBtn: {
    marginTop: SPACING.md,
    height: 46,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.pink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '800',
  },
});

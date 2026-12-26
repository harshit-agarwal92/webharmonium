import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  Pressable,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { Lock, AlertCircle, X } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS, RADII, SPACING } from '@/theme/colors';

interface AuthPromptModalProps {
  visible: boolean;
  trackTitle?: string | null;
  error?: string | null;
  onGoogleSignIn: () => Promise<void>;
  onDismiss: () => void;
}

export function AuthPromptModal({
  visible,
  trackTitle,
  error,
  onGoogleSignIn,
  onDismiss,
}: AuthPromptModalProps) {
  const [signingIn, setSigningIn] = useState(false);

  const handlePressSignIn = async () => {
    if (signingIn) return;
    setSigningIn(true);
    try {
      await onGoogleSignIn();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onDismiss}
    >
      <Pressable style={styles.backdrop} onPress={onDismiss}>
        <Pressable style={styles.card} onPress={() => {}}>
          <Pressable
            style={styles.closeBtn}
            onPress={onDismiss}
            hitSlop={10}
            accessibilityLabel="Close"
          >
            <X size={18} color={COLORS.textMuted} />
          </Pressable>

          <LinearGradient
            colors={[COLORS.pink, COLORS.purple]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.iconCircle}
          >
            <Lock size={22} color="#fff" />
          </LinearGradient>

          <Text style={styles.title}>Sign in to play music</Text>
          <Text style={styles.subtitle}>
            {trackTitle
              ? `Log in with your Google account to listen to "${trackTitle}". You can keep browsing and searching freely as a guest.`
              : 'Log in with your Google account to start playback on Sargam. You can keep browsing and searching freely as a guest.'}
          </Text>

          {error ? (
            <View style={styles.errorBox}>
              <AlertCircle size={14} color="#fca5a5" />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <Pressable
            style={({ pressed }) => [
              styles.googleBtn,
              (pressed || signingIn) && { opacity: 0.85 },
            ]}
            onPress={() => void handlePressSignIn()}
            disabled={signingIn}
            accessibilityLabel="Sign in with Google"
          >
            {signingIn ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={styles.googleBtnText}>Sign in with Google</Text>
            )}
          </Pressable>

          <Pressable
            style={styles.cancelBtn}
            onPress={onDismiss}
            disabled={signingIn}
          >
            <Text style={styles.cancelText}>Maybe later</Text>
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
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: COLORS.card,
    borderRadius: RADII.xl,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: SPACING.xxl,
    alignItems: 'center',
  },
  closeBtn: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.lg,
  },
  title: {
    color: COLORS.text,
    fontSize: 19,
    fontWeight: '800',
    textAlign: 'center',
  },
  subtitle: {
    color: COLORS.textMuted,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: SPACING.sm,
    marginBottom: SPACING.lg,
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
    marginBottom: SPACING.md,
    width: '100%',
  },
  errorText: {
    color: '#fca5a5',
    fontSize: 12,
    flex: 1,
  },
  googleBtn: {
    width: '100%',
    height: 46,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.pink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '800',
  },
  cancelBtn: {
    marginTop: SPACING.md,
    paddingVertical: SPACING.xs,
    paddingHorizontal: SPACING.lg,
  },
  cancelText: {
    color: COLORS.textDim,
    fontSize: 13,
    fontWeight: '600',
  },
});

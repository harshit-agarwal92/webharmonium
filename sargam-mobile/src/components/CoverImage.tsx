import React, { useState, useEffect } from 'react';
import { StyleSheet, View, type StyleProp, type ImageStyle } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Music2 } from 'lucide-react-native';
import { COLORS } from '@/theme/colors';

interface CoverImageProps {
  uri?: string | null;
  style?: StyleProp<ImageStyle>;
  borderRadius?: number;
}

export const CoverImage = React.memo(function CoverImage({
  uri,
  style,
  borderRadius = 14,
}: CoverImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [uri]);

  const validUri = uri && uri.startsWith('http') && !failed ? uri : null;

  if (!validUri) {
    return (
      <LinearGradient
        colors={['#3b0764', '#1e1b4b', COLORS.bg]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.fallback, { borderRadius }, style as object]}
      >
        <Music2 size={24} color="rgba(255,255,255,0.65)" />
      </LinearGradient>
    );
  }

  return (
    <View style={[styles.container, { borderRadius }, style as object]}>
      <Image
        source={{ uri: validUri }}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        transition={180}
        cachePolicy="memory-disk"
        onError={() => setFailed(true)}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    backgroundColor: '#1b1724',
  },
  fallback: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});

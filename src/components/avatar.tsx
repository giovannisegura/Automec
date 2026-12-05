import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { Colors } from '@/constants/theme';
import { profilePhotoUrl } from '@/lib/photo';

type Props = {
  userId: string;
  size?: number;
  /** Cambia cuando la persona sube una foto nueva, para volver a cargarla. */
  version?: string | number;
};

/** Foto de una persona; si no tiene (o no puedo verla), una silueta. */
export function Avatar({ userId, size = 56, version }: Props) {
  const [loaded, setLoaded] = useState<{ key: string; url: string | null } | null>(null);
  const key = `${userId}:${version ?? ''}`;

  useEffect(() => {
    let cancelled = false;
    profilePhotoUrl(userId)
      .then((url) => {
        if (!cancelled) setLoaded({ key, url });
      })
      .catch(() => {
        if (!cancelled) setLoaded({ key, url: null });
      });
    return () => {
      cancelled = true;
    };
  }, [userId, key]);

  const url = loaded?.key === key ? loaded.url : null;
  const shape = { width: size, height: size, borderRadius: size / 2 };
  return url ? (
    <Image source={{ uri: url }} style={[styles.image, shape]} accessibilityLabel="Foto de la persona" />
  ) : (
    <View style={[styles.empty, shape]}>
      <Text style={{ fontSize: size * 0.5 }}>👤</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  image: { backgroundColor: Colors.surface, borderWidth: 2, borderColor: Colors.background },
  empty: { alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.surface },
});

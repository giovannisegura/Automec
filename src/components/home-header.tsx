import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Brand } from '@/components/ui';
import { Colors } from '@/constants/theme';
import { useAuth } from '@/lib/auth';

/** Cabecera de las pantallas de inicio: la marca y, a la derecha, mi foto (abre "Mi cuenta"). */
export function HomeHeader() {
  const { session, profile } = useAuth();
  return (
    <View style={styles.row}>
      <Brand />
      {session ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Mi cuenta"
          hitSlop={8}
          onPress={() => router.push('/account')}
          style={({ pressed }) => [styles.avatar, pressed && styles.pressed]}>
          <Avatar userId={session.user.id} size={44} version={profile?.photo_path ?? ''} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  avatar: { borderRadius: 26, borderWidth: 2, borderColor: Colors.primary, padding: 2 },
  pressed: { opacity: 0.6 },
});

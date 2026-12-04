import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, ErrorText, LoadingScreen, Screen, Subtitle, Title } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { useServiceTypes } from '@/lib/services';

export default function DriverHome() {
  const { profile, signOut } = useAuth();
  const { services, failed, retry } = useServiceTypes();
  const [selected, setSelected] = useState<string | null>(null);

  if (!services && !failed) return <LoadingScreen />;

  const firstName = profile?.full_name.split(' ')[0] ?? '';
  const chosen = services?.find((service) => service.id === selected);

  return (
    <Screen>
      <Title>Hola{firstName ? `, ${firstName}` : ''}</Title>
      <Subtitle>¿Qué necesitas?</Subtitle>

      {failed ? (
        <>
          <ErrorText>No pudimos cargar los servicios. Revisa tu conexión.</ErrorText>
          <Button label="Reintentar" onPress={retry} />
        </>
      ) : null}

      <View style={styles.grid}>
        {services?.map((service) => {
          const isSelected = service.id === selected;
          return (
            <Pressable
              key={service.id}
              accessibilityRole="button"
              aria-selected={isSelected}
              onPress={() => setSelected(service.id)}
              style={[styles.card, isSelected && styles.cardSelected]}>
              <Text style={styles.icon}>{service.icon}</Text>
              <Text style={styles.cardTitle}>{service.name}</Text>
              <Text style={styles.cardDetail}>{service.description}</Text>
            </Pressable>
          );
        })}
      </View>

      {chosen ? (
        <View style={styles.notice}>
          <Text style={styles.noticeText}>
            Pronto podrás pedir {chosen.name.toLowerCase()} desde aquí: es lo siguiente que vamos a
            construir.
          </Text>
        </View>
      ) : null}

      <Button label="Cerrar sesión" variant="secondary" onPress={() => void signOut()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  card: {
    flexBasis: '47%',
    flexGrow: 1,
    padding: Spacing.md,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: Colors.surface,
    gap: Spacing.xs,
  },
  cardSelected: { borderColor: Colors.primary, backgroundColor: Colors.primarySoft },
  icon: { fontSize: 32 },
  cardTitle: { fontSize: 17, fontWeight: '700', color: Colors.text },
  cardDetail: { fontSize: 13, lineHeight: 18, color: Colors.textSecondary },
  notice: { padding: Spacing.md, borderRadius: 12, backgroundColor: Colors.primarySoft },
  noticeText: { fontSize: 14, lineHeight: 20, color: Colors.text },
});

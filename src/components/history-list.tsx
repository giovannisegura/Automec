import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BackLink, Button, Card, ErrorText, LoadingScreen, Screen, Title } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { formatSoles } from '@/lib/format';
import { useServiceTypes } from '@/lib/services';
import type { ServiceRequest } from '@/lib/types';

export type HistoryItem = { request: ServiceRequest; amount: number | null };

type Props = {
  items: HistoryItem[] | null;
  failed: boolean;
  onRetry: () => void;
  onOpen: (requestId: string) => void;
};

/** Lista de servicios terminados, compartida por chofer y proveedor. */
export function HistoryList({ items, failed, onRetry, onOpen }: Props) {
  const { services } = useServiceTypes();
  if (!items && !failed) return <LoadingScreen />;

  return (
    <Screen>
      <BackLink />
      <Title>Historial</Title>

      {failed ? (
        <>
          <ErrorText>No pudimos cargar el historial. Revisa tu conexión.</ErrorText>
          <Button label="Reintentar" onPress={onRetry} />
        </>
      ) : null}

      {items?.length === 0 ? (
        <Card>
          <Text style={styles.text}>Aún no tienes servicios terminados.</Text>
        </Card>
      ) : null}

      {items?.map(({ request, amount }) => {
        const service = services?.find((item) => item.id === request.service_type_id);
        const cancelled = request.status === 'cancelled';
        return (
          <Pressable
            key={request.id}
            accessibilityRole="button"
            onPress={() => onOpen(request.id)}
            style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
            <View style={styles.header}>
              <Text style={styles.title}>{service ? `${service.icon} ${service.name}` : 'Servicio'}</Text>
              <Text style={styles.meta}>
                {new Date(request.created_at).toLocaleDateString('es-PE', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </Text>
            </View>
            <Text style={styles.text}>{request.address}</Text>
            <Text style={[styles.status, cancelled && styles.cancelled]}>
              {cancelled ? 'Cancelado' : `Completado${amount !== null ? ` · ${formatSoles(amount)}` : ''}`}
            </Text>
          </Pressable>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  item: {
    padding: Spacing.md,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: Colors.border,
    gap: Spacing.xs,
  },
  pressed: { backgroundColor: Colors.surface },
  header: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.sm },
  title: { flex: 1, fontSize: 17, fontWeight: '700', color: Colors.text },
  meta: { fontSize: 13, color: Colors.textSecondary },
  text: { fontSize: 15, lineHeight: 20, color: Colors.text },
  status: { fontSize: 14, fontWeight: '700', color: Colors.success },
  cancelled: { color: Colors.textSecondary },
});

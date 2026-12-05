import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Card, ErrorText, LoadingScreen, Screen, Subtitle, Title } from '@/components/ui';
import { Colors, Shadows, Spacing } from '@/constants/theme';
import { HomeHeader } from '@/components/home-header';
import { useAuth } from '@/lib/auth';
import { ACTIVE_STATUSES, DRIVER_STATUS } from '@/lib/format';
import { usePolling } from '@/lib/polling';
import { useServiceTypes } from '@/lib/services';
import { removeOldRequestPhotos } from '@/lib/request-photo';
import { supabase } from '@/lib/supabase';
import type { RequestStatus } from '@/lib/types';

type ActiveRequest = { id: string; status: RequestStatus; service_type_id: string };

export default function DriverHome() {
  const { profile, session } = useAuth();
  const userId = session?.user.id ?? '';
  const { services, failed, retry } = useServiceTypes();

  // La solicitud en curso del chofer, si tiene una.
  const active = usePolling(async () => {
    const { data, error } = await supabase
      .from('service_requests')
      .select('id, status, service_type_id')
      .eq('driver_id', userId)
      .in('status', ACTIVE_STATUSES)
      .limit(1);
    if (error) throw error;
    return { request: (data[0] as ActiveRequest | undefined) ?? null };
  });

  // Al abrir la app se cierran las solicitudes que ya vencieron.
  useEffect(() => {
    void supabase.rpc('expire_stale_requests').then(() => undefined, () => undefined);
    // Y se borran mis fotos de problemas antiguas, para no ocupar espacio.
    if (userId) void removeOldRequestPhotos(userId).catch(() => undefined);
  }, [userId]);

  if ((!services && !failed) || (!active.data && !active.failed)) return <LoadingScreen />;

  const firstName = profile?.full_name.split(' ')[0] ?? '';
  const current = active.data?.request ?? null;
  const currentService = services?.find((service) => service.id === current?.service_type_id);

  function openRequest(id: string) {
    router.push({ pathname: '/driver/request/[id]', params: { id } });
  }

  return (
    <Screen>
      <HomeHeader />
      <Title>Hola{firstName ? `, ${firstName}` : ''}</Title>

      {current ? (
        <Card highlight>
          <Text style={styles.activeTitle}>
            {currentService ? `${currentService.icon} ${currentService.name}` : 'Solicitud en curso'}
          </Text>
          <Text style={styles.activeStatus}>{DRIVER_STATUS[current.status]}</Text>
          <Button label="Ver mi solicitud" onPress={() => openRequest(current.id)} />
        </Card>
      ) : (
        <Subtitle>¿Qué auxilio necesitas hoy?</Subtitle>
      )}

      {failed || active.failed ? (
        <>
          <ErrorText>No pudimos cargar la información. Revisa tu conexión.</ErrorText>
          <Button
            label="Reintentar"
            onPress={() => {
              retry();
              active.refresh();
            }}
          />
        </>
      ) : null}

      {profile && !profile.photo_path ? (
        <Card highlight>
          <Text style={styles.activeTitle}>Falta tu foto</Text>
          <Text style={styles.activeStatus}>
            Es obligatoria para pedir ayuda: así quien te auxilie sabrá a quién busca.
          </Text>
          <Button label="Subir mi foto" onPress={() => router.push('/photo')} />
        </Card>
      ) : null}

      {!current ? (
        <View style={styles.grid}>
          {services?.map((service) => (
            <Pressable
              key={service.id}
              accessibilityRole="button"
              onPress={() =>
                router.push({ pathname: '/driver/new', params: { service: service.id } })
              }
              style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}>
              <View style={styles.iconBadge}>
                <Text style={styles.icon}>{service.icon}</Text>
              </View>
              <Text style={styles.cardTitle}>{service.name}</Text>
              <Text style={styles.cardDetail}>{service.description}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      <Button
        label={profile?.doc_types?.includes('dni_front') ? 'Mis documentos' : 'Mis documentos (falta tu DNI)'}
        variant="secondary"
        onPress={() => router.push('/driver/documents')}
      />
      <Button
        label="Historial de servicios"
        variant="secondary"
        onPress={() => router.push('/driver/history')}
      />
      <Button label="Mi cuenta" variant="secondary" onPress={() => router.push('/account')} />
      <Button label="Ayuda y reclamos" variant="secondary" onPress={() => router.push('/help')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  card: {
    flexBasis: '47%',
    flexGrow: 1,
    padding: Spacing.md,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
    boxShadow: Shadows.card,
    gap: Spacing.xs,
  },
  cardPressed: { borderColor: Colors.primary, backgroundColor: Colors.primarySoft, transform: [{ scale: 0.98 }] },
  iconBadge: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primarySoft,
    marginBottom: Spacing.xs,
  },
  icon: { fontSize: 28 },
  cardTitle: { fontSize: 17, fontWeight: '800', color: Colors.text },
  cardDetail: { fontSize: 13, lineHeight: 18, color: Colors.textSecondary },
  activeTitle: { fontSize: 19, fontWeight: '800', color: Colors.text },
  activeStatus: { fontSize: 15, color: Colors.text },
});

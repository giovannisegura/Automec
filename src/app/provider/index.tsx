import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { ratingSummary } from '@/components/rating';
import { Button, Card, ErrorText, LoadingScreen, Screen, Subtitle, Title } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { HomeHeader } from '@/components/home-header';
import { useAuth } from '@/lib/auth';
import {
  ACTIVE_STATUSES,
  distanceKm,
  formatDistance,
  formatSoles,
  minutesAgo,
  PROVIDER_STATUS,
} from '@/lib/format';
import { unwrap, usePolling } from '@/lib/polling';
import { useServiceTypes } from '@/lib/services';
import { supabase } from '@/lib/supabase';
import { useProviderLocation } from '@/lib/tracking';
import type { Offer, Provider, ServiceRequest, VerificationStatus } from '@/lib/types';

const VERIFICATION: Record<VerificationStatus, { label: string; detail: string; color: string }> = {
  pending: {
    label: 'En revisión',
    detail: 'Sube tu foto y los documentos que tengas. Cuando te aprobemos podrás recibir solicitudes.',
    color: Colors.warning,
  },
  approved: {
    label: 'Verificado',
    detail: 'Ya puedes recibir solicitudes de los servicios que ofreces.',
    color: Colors.success,
  },
  rejected: {
    label: 'No aprobado',
    detail: 'No pudimos verificar tus datos. Escríbenos para revisarlo.',
    color: Colors.danger,
  },
};

export default function ProviderHome() {
  const { session, profile, signOut } = useAuth();
  const userId = session?.user.id ?? '';
  const { services } = useServiceTypes();
  const [toggling, setToggling] = useState(false);
  const { data, failed, refresh } = usePolling(async () => {
    const provider = unwrap(
      await supabase
        .from('providers')
        .select('id, business_name, verification_status, is_available, rating_avg, rating_count, doc_types, radius_km')
        .eq('id', userId)
        .maybeSingle(),
    ) as Provider;
    const offered = unwrap(
      await supabase.from('provider_services').select('service_type_id').eq('provider_id', userId),
    ) as { service_type_id: string }[];
    // Las reglas de la base solo devuelven las solicitudes abiertas de mis servicios
    // y aquellas en las que ya oferté.
    const requests = unwrap(
      await supabase
        .from('service_requests')
        .select('*')
        .in('status', ACTIVE_STATUSES)
        .order('created_at', { ascending: false })
        .limit(50),
    ) as ServiceRequest[];
    const offers = unwrap(
      await supabase.from('offers').select('*').eq('provider_id', userId),
    ) as Offer[];
    return { provider, serviceCount: offered.length, requests, offers };
  });

  // Con la app abierta se sigue mi ubicación para mostrar distancias; solo se
  // comparte con un chofer cuando eligió mi oferta y voy en camino.
  const onTheWay =
    data?.requests.some(
      (request) =>
        (request.status === 'accepted' || request.status === 'en_route') &&
        data.offers.some((offer) => offer.id === request.accepted_offer_id),
    ) ?? false;
  const myCoords = useProviderLocation({
    userId,
    watch: data?.provider.verification_status === 'approved',
    share: onTheWay,
  });

  // Al abrir la app se cierran las solicitudes que ya vencieron.
  useEffect(() => {
    void supabase.rpc('expire_stale_requests').then(() => undefined, () => undefined);
  }, []);

  if (!data) {
    if (!failed) return <LoadingScreen />;
    return (
      <Screen>
        <Title>Mi negocio</Title>
        <ErrorText>No pudimos cargar tus datos. Revisa tu conexión.</ErrorText>
        <Button label="Reintentar" onPress={refresh} />
        <Button label="Cerrar sesión" variant="secondary" onPress={() => void signOut()} />
      </Screen>
    );
  }

  const { provider, serviceCount, requests, offers } = data;
  const verification = VERIFICATION[provider.verification_status];
  const approved = provider.verification_status === 'approved';
  const hasPhoto = Boolean(profile?.photo_path);
  const offerByRequest = new Map(offers.map((offer) => [offer.request_id, offer]));

  const jobs = requests.filter(
    (request) =>
      request.status !== 'open' && offerByRequest.get(request.id)?.id === request.accepted_offer_id,
  );
  // Las abiertas que caen fuera de mi radio de trabajo no se muestran (salvo que ya haya ofertado).
  const radius = provider.radius_km ?? null;
  const open = requests.filter(
    (request) =>
      request.status === 'open' &&
      (radius === null || !myCoords || offerByRequest.has(request.id) || distanceKm(myCoords, request) <= radius),
  );

  async function setAvailable(value: boolean) {
    setToggling(true);
    await supabase.from('providers').update({ is_available: value }).eq('id', userId);
    setToggling(false);
    refresh();
  }

  function renderRequest(request: ServiceRequest) {
    const service = services?.find((item) => item.id === request.service_type_id);
    const myOffer = offerByRequest.get(request.id);
    const isJob = request.status !== 'open';
    return (
      <Pressable
        key={request.id}
        accessibilityRole="button"
        onPress={() => router.push({ pathname: '/provider/request/[id]', params: { id: request.id } })}
        style={({ pressed }) => [styles.request, isJob && styles.job, pressed && styles.pressed]}>
        <View style={styles.requestHeader}>
          <Text style={styles.requestTitle}>
            {service ? `${service.icon} ${service.name}` : 'Servicio'}
          </Text>
          <Text style={styles.requestMeta}>
            {myCoords ? formatDistance(distanceKm(myCoords, request)) : minutesAgo(request.created_at)}
          </Text>
        </View>
        <Text style={styles.requestAddress}>{request.address}</Text>
        {isJob ? (
          <Text style={styles.tag}>
            {PROVIDER_STATUS[request.status]}
            {myOffer ? ` · ${formatSoles(myOffer.amount)}` : ''}
          </Text>
        ) : myOffer ? (
          <Text style={styles.tag}>Oferta enviada · {formatSoles(myOffer.amount)}</Text>
        ) : (
          <Text style={styles.requestMeta}>Toca para ver y ofertar · {minutesAgo(request.created_at)}</Text>
        )}
      </Pressable>
    );
  }

  return (
    <Screen>
      <HomeHeader />
      <Title>{provider.business_name || 'Mi negocio'}</Title>

      {!hasPhoto ? (
        <Card highlight>
          <Text style={styles.verification}>Falta tu foto</Text>
          <Text style={styles.verificationDetail}>
            Es obligatoria: sin tu foto no puedes enviar ofertas. El chofer la verá junto a tu
            oferta para saber quién llegará.
          </Text>
          <Button label="Subir mi foto" onPress={() => router.push('/photo')} />
        </Card>
      ) : null}

      {!provider.doc_types?.includes('dni_front') ? (
        <Card highlight>
          <Text style={styles.verification}>Falta la foto de tu DNI</Text>
          <Text style={styles.verificationDetail}>
            Es obligatoria: sin ella no puedes enviar ofertas. Comprueba que eres tú y que el número
            coincide con el que registraste. El chofer nunca la ve.
          </Text>
          <Button label="Subir mi DNI" onPress={() => router.push('/provider/documents')} />
        </Card>
      ) : null}

      {!approved ? (
        <Card>
          <Text style={[styles.verification, { color: verification.color }]}>
            {verification.label}
          </Text>
          <Text style={styles.verificationDetail}>{verification.detail}</Text>
          {provider.verification_status === 'pending' ? (
            <Button label="Subir mis documentos" onPress={() => router.push('/provider/documents')} />
          ) : null}
        </Card>
      ) : null}

      {approved ? (
        <Card highlight={provider.is_available}>
          <View style={styles.availability}>
            <View style={styles.availabilityText}>
              <Text style={styles.verification}>
                {provider.is_available ? 'Disponible' : 'No disponible'}
              </Text>
              <Text style={styles.verificationDetail}>
                {provider.is_available
                  ? 'Estás recibiendo solicitudes.'
                  : 'No verás solicitudes nuevas hasta que te actives.'}
              </Text>
            </View>
            <Switch
              accessibilityLabel="Disponible para recibir solicitudes"
              value={provider.is_available}
              disabled={toggling}
              onValueChange={(value) => void setAvailable(value)}
              trackColor={{ true: Colors.primary, false: Colors.border }}
            />
          </View>
          <Text style={styles.requestMeta}>
            {ratingSummary(provider.rating_avg, provider.rating_count)}
          </Text>
        </Card>
      ) : null}

      {failed ? <ErrorText>Sin conexión. Mostrando la última información.</ErrorText> : null}

      {serviceCount === 0 ? (
        <Card highlight>
          <Text style={styles.verificationDetail}>
            Aún no eliges qué servicios ofreces. Sin eso no te llegarán solicitudes.
          </Text>
        </Card>
      ) : null}

      {approved && jobs.length > 0 ? (
        <>
          <Subtitle>Tus trabajos en curso</Subtitle>
          {jobs.map(renderRequest)}
        </>
      ) : null}

      {approved && serviceCount > 0 && provider.is_available ? (
        <>
          <Subtitle>Solicitudes abiertas</Subtitle>
          {open.length === 0 ? (
            <Card>
              <Text style={styles.verificationDetail}>
                No hay solicitudes por ahora{radius ? ` a menos de ${radius} km` : ''}. Esta lista se
                actualiza sola.
              </Text>
            </Card>
          ) : (
            open.map(renderRequest)
          )}
        </>
      ) : null}

      <Button
        label={serviceCount > 0 ? `Mis servicios (${serviceCount})` : 'Elegir mis servicios'}
        variant={serviceCount > 0 ? 'secondary' : 'primary'}
        onPress={() => router.push('/provider/services')}
      />
      <Button label="Pagos" variant="secondary" onPress={() => router.push('/provider/payments')} />
      <Button
        label={`Mis documentos (${provider.doc_types?.length ?? 0} subidos)`}
        variant="secondary"
        onPress={() => router.push('/provider/documents')}
      />
      {approved ? (
        <Button
          label="Historial de servicios"
          variant="secondary"
          onPress={() => router.push('/provider/history')}
        />
      ) : null}
      <Button label="Mi cuenta" variant="secondary" onPress={() => router.push('/account')} />
      <Button label="Ayuda y reclamos" variant="secondary" onPress={() => router.push('/help')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  verification: { fontSize: 16, fontWeight: '700', color: Colors.text },
  availability: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  availabilityText: { flex: 1, gap: 2 },
  verificationDetail: { fontSize: 14, lineHeight: 20, color: Colors.text },
  request: {
    padding: Spacing.md,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: Colors.border,
    gap: Spacing.xs,
  },
  job: { borderColor: Colors.primary, backgroundColor: Colors.primarySoft },
  pressed: { backgroundColor: Colors.surface },
  requestHeader: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.sm },
  requestTitle: { flex: 1, fontSize: 17, fontWeight: '700', color: Colors.text },
  requestMeta: { fontSize: 13, color: Colors.textSecondary },
  requestAddress: { fontSize: 15, lineHeight: 20, color: Colors.text },
  tag: { fontSize: 14, fontWeight: '700', color: Colors.primary },
});

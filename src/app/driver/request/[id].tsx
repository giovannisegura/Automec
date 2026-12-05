import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, Share, StyleSheet, Text, View } from 'react-native';

import {
  BackLink,
  Button,
  Card,
  Detail,
  ErrorText,
  LoadingScreen,
  Screen,
  Subtitle,
  Title,
} from '@/components/ui';
import { Avatar } from '@/components/avatar';
import { Chat } from '@/components/chat';
import { DocChecks } from '@/components/checks';
import { MapView } from '@/components/map-view';
import { PaidCard } from '@/components/paid';
import { RatingCard, ratingSummary } from '@/components/rating';
import { RequestDetails } from '@/components/request-details';
import { SafetyCard } from '@/components/safety';
import { StatusSteps } from '@/components/status-steps';
import { Colors, Spacing } from '@/constants/theme';
import {
  distanceKm,
  DRIVER_STATUS,
  formatDistance,
  formatSoles,
  whatsappUrl,
} from '@/lib/format';
import type { MapMarker } from '@/lib/map-html';
import { unwrap, usePolling } from '@/lib/polling';
import { useAuth } from '@/lib/auth';
import { payMethodLabel, payMethodsText } from '@/lib/payments';
import { useRoute } from '@/lib/route';
import { countChecks, providerChecks } from '@/lib/service-forms';
import { useServiceTypes } from '@/lib/services';
import { supabase } from '@/lib/supabase';
import type { Coords, Offer, ServiceRequest } from '@/lib/types';

type Contact = { full_name: string; phone: string };
type Review = { stars: number; comment: string };
type ProviderRow = {
  id: string;
  business_name: string;
  lat: number | null;
  lng: number | null;
  rating_avg: number | null;
  rating_count: number;
  doc_types: string[];
  pay_methods: string[];
};

/** Motivos para cancelar cuando ya se aceptó una oferta (el último queda como reporte). */
const CANCEL_REASONS = [
  'El proveedor demora demasiado',
  'Ya resolví el problema',
  'Pedí el servicio por error',
  'El proveedor me pidió cancelar o pagar por fuera',
  'Otro motivo',
];

export default function DriverRequest() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const userId = session?.user.id ?? '';
  const { services } = useServiceTypes();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  /** Opiniones ya consultadas de cada proveedor. */
  const [reviews, setReviews] = useState<Record<string, Review[]>>({});

  const { data, failed, refresh } = usePolling(async () => {
    const request = unwrap(
      await supabase.from('service_requests').select('*').eq('id', id).maybeSingle(),
    ) as ServiceRequest;
    const offers = unwrap(
      await supabase.from('offers').select('*').eq('request_id', id).order('amount'),
    ) as Offer[];

    const names = new Map<string, string>();
    const reputations = new Map<string, string>();
    const positions = new Map<string, Coords>();
    const documents = new Map<string, string[]>();
    const payments = new Map<string, string>();
    if (offers.length > 0) {
      const providers = unwrap(
        await supabase
          .from('providers')
          .select('id, business_name, lat, lng, rating_avg, rating_count, doc_types, pay_methods')
          .in(
            'id',
            offers.map((offer) => offer.provider_id),
          ),
      ) as ProviderRow[];
      for (const provider of providers) {
        names.set(provider.id, provider.business_name);
        documents.set(provider.id, provider.doc_types ?? []);
        payments.set(provider.id, payMethodsText(provider.pay_methods));
        reputations.set(provider.id, ratingSummary(provider.rating_avg, provider.rating_count));
        if (provider.lat !== null && provider.lng !== null) {
          positions.set(provider.id, { lat: provider.lat, lng: provider.lng });
        }
      }
    }

    // El teléfono del proveedor solo está disponible cuando ya se aceptó su oferta.
    const accepted = offers.find((offer) => offer.id === request.accepted_offer_id) ?? null;
    let contact: Contact | null = null;
    if (accepted) {
      const result = await supabase
        .from('profiles')
        .select('full_name, phone')
        .eq('id', accepted.provider_id)
        .maybeSingle();
      contact = (result.data as Contact | null) ?? null;
    }
    // La posición del proveedor solo se muestra mientras viene en camino o trabaja.
    const tracking = ['accepted', 'en_route', 'in_progress'].includes(request.status);
    const providerCoords = (accepted && tracking && positions.get(accepted.provider_id)) || null;

    // Código que le diré a quien llegue, para confirmar que es la persona correcta.
    let code = '';
    if (request.status === 'accepted' || request.status === 'en_route') {
      const result = await supabase
        .from('request_codes')
        .select('code')
        .eq('request_id', id)
        .maybeSingle();
      code = (result.data as { code: string } | null)?.code ?? '';
    }

    let myStars: number | null = null;
    if (request.status === 'completed') {
      const rating = await supabase
        .from('ratings')
        .select('stars')
        .eq('request_id', id)
        .eq('rater_id', userId)
        .maybeSingle();
      myStars = (rating.data as { stars: number } | null)?.stars ?? null;
    }
    return {
      request,
      offers,
      names,
      reputations,
      positions,
      documents,
      payments,
      accepted,
      contact,
      providerCoords,
      myStars,
      code,
    };
  });

  // El trayecto se dibuja mientras el auxilio viene en camino.
  const coming = data?.request.status === 'accepted' || data?.request.status === 'en_route';
  const route = useRoute((coming && data?.providerCoords) || null, data?.request ?? null);

  if (!data) {
    if (!failed) return <LoadingScreen />;
    return (
      <Screen>
        <BackLink />
        <ErrorText>No pudimos cargar tu solicitud. Revisa tu conexión.</ErrorText>
        <Button label="Reintentar" onPress={refresh} />
      </Screen>
    );
  }

  const {
    request,
    offers,
    names,
    reputations,
    positions,
    documents,
    payments,
    accepted,
    contact,
    providerCoords,
    myStars,
    code,
  } = data;
  const service = services?.find((item) => item.id === request.service_type_id);
  const pending = offers.filter((offer) => offer.status === 'pending');
  // En cada servicio cuentan documentos distintos (un cerrajero no necesita SOAT).
  const relevant = providerChecks(request.service_type_id);
  // Etiquetas para comparar rápido cuando hay varias ofertas.
  const badges = new Map<string, string>();
  if (pending.length > 1) {
    const checks = (offer: Offer) => countChecks(documents.get(offer.provider_id) ?? [], relevant);
    const cheapest = pending.reduce((best, offer) => (offer.amount < best.amount ? offer : best));
    const safest = pending.reduce((best, offer) => (checks(offer) > checks(best) ? offer : best));
    const fastest = pending.reduce((best, offer) => (offer.eta_minutes < best.eta_minutes ? offer : best));
    const tags = new Map<string, string[]>();
    const tag = (offer: Offer, label: string) => tags.set(offer.id, [...(tags.get(offer.id) ?? []), label]);
    tag(cheapest, 'Mejor precio');
    if (checks(safest) > 0) tag(safest, 'Más documentos');
    tag(fastest, 'Llega primero');
    tags.forEach((labels, id) => badges.set(id, labels.join(' · ')));
  }
  const canCancel = ['open', 'accepted', 'en_route'].includes(request.status);
  const finished = request.status === 'completed' || request.status === 'cancelled';
  const markers: MapMarker[] = [
    {
      id: 'me',
      emoji: '📍',
      label: 'Tu ubicación',
      lat: request.lat,
      lng: request.lng,
    },
  ];
  if (providerCoords)
    markers.push({
      id: 'provider',
      emoji: '🚚',
      label: 'Tu auxilio',
      ...providerCoords,
    });

  async function accept(offerId: string) {
    setBusy(offerId);
    setError(null);
    const { error: rpcError } = await supabase.rpc('accept_offer', {
      offer: offerId,
    });
    setBusy(null);
    if (rpcError) setError('No se pudo aceptar la oferta. Puede que ya no esté disponible.');
    refresh();
  }

  // Avisa a un familiar o amigo quién viene y dónde estoy.
  function share() {
    if (!accepted) return;
    const lines = [
      'Pedí un auxilio vial por Automec.',
      `Me atiende: ${names.get(accepted.provider_id) || 'un proveedor'}${contact?.full_name ? ` (${contact.full_name})` : ''}`,
      contact?.phone ? `Su celular: ${contact.phone}` : '',
      `Estoy aquí: https://www.google.com/maps?q=${request.lat},${request.lng}`,
      request.address ? `Referencia: ${request.address}` : '',
    ];
    void Share.share({ message: lines.filter(Boolean).join('\n') }).catch(() => undefined);
  }

  // Comprobante en texto, para guardarlo o enviarlo.
  function receipt() {
    if (!accepted) return;
    const lines = [
      'Comprobante de servicio - Automec',
      `Servicio: ${service?.name ?? 'Auxilio vial'}`,
      `Fecha: ${new Date(request.created_at).toLocaleString('es-PE')}`,
      `Atendió: ${names.get(accepted.provider_id) || 'Proveedor'}${contact?.full_name ? ` (${contact.full_name})` : ''}`,
      `Monto: ${formatSoles(accepted.amount)}${request.payment_method ? ` (${payMethodLabel(request.payment_method)})` : ''}`,
      request.vehicle ? `Vehículo: ${request.vehicle}` : '',
      `Lugar: ${request.address}`,
      `Código: ${request.id.slice(0, 8).toUpperCase()}`,
      'Servicio prestado y cobrado por el proveedor. Automec solo conecta a las partes y no hace reembolsos.',
      'Este comprobante es informativo y no reemplaza a una boleta o factura.',
    ];
    void Share.share({ message: lines.filter(Boolean).join('\n') }).catch(() => undefined);
  }

  async function loadReviews(providerId: string) {
    const { data: rows } = await supabase.rpc('provider_reviews', { provider: providerId });
    setReviews((current) => ({ ...current, [providerId]: (rows as Review[] | null) ?? [] }));
  }

  async function answerPrice(accept: boolean) {
    setBusy('price');
    setError(null);
    const { error: rpcError } = await supabase.rpc('answer_price', { request: id, accept });
    setBusy(null);
    if (rpcError) setError('No se pudo registrar tu respuesta. Inténtalo de nuevo.');
    refresh();
  }

  async function cancel(reason = '') {
    setBusy('cancel');
    setError(null);
    const { error: rpcError } = await supabase.rpc('cancel_request', {
      request: id,
      reason,
    });
    setBusy(null);
    setConfirmCancel(false);
    if (rpcError) setError('No se pudo cancelar: el trabajo ya empezó o terminó.');
    refresh();
  }

  return (
    <Screen>
      <BackLink />
      <Title>{service ? `${service.icon} ${service.name}` : 'Tu solicitud'}</Title>

      <Card highlight>
        <Text style={styles.status}>
          {request.expired ? 'La solicitud venció' : DRIVER_STATUS[request.status]}
        </Text>
        <StatusSteps status={request.status} />
        {request.status === 'open' ? (
          <Text style={styles.statusDetail}>
            {pending.length === 0
              ? 'Avisamos a los proveedores cercanos. Las ofertas aparecerán aquí. Si en 3 horas no eliges ninguna, la solicitud se cierra sola.'
              : 'Compara y elige la oferta que prefieras.'}
          </Text>
        ) : null}
        {request.expired ? (
          <Text style={styles.statusDetail}>
            Pasó mucho tiempo sin que se concrete. Si aún necesitas ayuda, vuelve al inicio y pídela de nuevo.
          </Text>
        ) : null}
        {providerCoords && request.status !== 'in_progress' ? (
          <Text style={styles.statusDetail}>
            Tu auxilio está {formatDistance(route?.km ?? distanceKm(providerCoords, request))}
            {route?.minutes ? ` y llega en unos ${route.minutes} min` : ''}.
          </Text>
        ) : null}
        {request.status === 'completed' && accepted ? (
          <Text style={styles.statusDetail}>
            {request.payment_method
              ? `Pagaste ${formatSoles(accepted.amount)} (${payMethodLabel(request.payment_method)}).`
              : `Paga ${formatSoles(accepted.amount)} directamente al proveedor.`}
          </Text>
        ) : null}
      </Card>

      {!finished ? <MapView markers={markers} route={route} /> : null}
      {__DEV__ && route?.problem ? <ErrorText>Ruta por calles: {route.problem}</ErrorText> : null}

      {error ? <ErrorText>{error}</ErrorText> : null}
      {failed ? <ErrorText>Sin conexión. Mostrando la última información.</ErrorText> : null}

      {request.status === 'in_progress' && request.proposed_amount && accepted ? (
        <Card highlight>
          <Text style={styles.status}>Te proponen cambiar el precio</Text>
          <Detail label="Precio acordado" value={formatSoles(accepted.amount)} />
          <Detail label="Precio nuevo" value={formatSoles(request.proposed_amount)} />
          <Detail label="Motivo" value={request.proposed_reason} />
          <Text style={styles.statusDetail}>
            Tú decides. Si no aceptas, sigue valiendo el precio acordado.
          </Text>
          <Button label="Aceptar el precio nuevo" loading={busy === 'price'} onPress={() => void answerPrice(true)} />
          <Button
            label="No acepto"
            variant="secondary"
            disabled={busy !== null}
            onPress={() => void answerPrice(false)}
          />
        </Card>
      ) : null}

      {accepted ? (
        <Card>
          <View style={styles.person}>
            <Avatar userId={accepted.provider_id} size={72} />
            <Text style={styles.offerName}>{names.get(accepted.provider_id) || 'Proveedor'}</Text>
          </View>
          <DocChecks docTypes={documents.get(accepted.provider_id) ?? []} checks={relevant} />
          <Detail label="Monto acordado" value={formatSoles(accepted.amount)} />
          <Detail label="Llegada estimada" value={`${accepted.eta_minutes} min`} />
          <Detail label="Acepta pago con" value={payments.get(accepted.provider_id) ?? 'Efectivo'} />
          <Detail label="Atiende" value={contact?.full_name ?? ''} />
          <Detail label="Nota" value={accepted.note} />
          {contact?.phone && request.status !== 'completed' && request.status !== 'cancelled' ? (
            <Button
              label={`Llamar al ${contact.phone}`}
              variant="secondary"
              onPress={() => void Linking.openURL(`tel:${contact.phone}`)}
            />
          ) : null}
          {contact?.phone && request.status !== 'completed' && request.status !== 'cancelled' ? (
            <Button
              label="Escribir por WhatsApp"
              variant="secondary"
              onPress={() => void Linking.openURL(whatsappUrl(contact.phone))}
            />
          ) : null}
        </Card>
      ) : null}

      {code ? (
        <Card highlight>
          <Text style={styles.codeLabel}>Tu código de llegada</Text>
          <Text style={styles.code}>{code.split('').join(' ')}</Text>
          <Text style={styles.statusDetail}>
            Díselo a quien llegue solo cuando lo tengas enfrente y sea la persona de la foto. Así
            confirmas que es quien aceptaste.
          </Text>
        </Card>
      ) : null}

      {accepted && request.status !== 'cancelled' ? (
        <Chat requestId={request.id} userId={userId} who="proveedor" active={!finished} />
      ) : null}

      {request.status === 'completed' && accepted ? (
        <Button label="Compartir comprobante" variant="secondary" onPress={receipt} />
      ) : null}

      {accepted && !finished ? (
        <Button label="Compartir con un familiar" variant="secondary" onPress={share} />
      ) : null}

      {accepted && request.status !== 'cancelled' ? (
        <SafetyCard requestId={request.id} who="proveedor" active={!finished} />
      ) : null}

      {request.status === 'completed' && accepted ? (
        <PaidCard
          requestId={request.id}
          agreed={accepted.amount}
          paid={request.paid_amount ?? null}
          onDone={refresh}
        />
      ) : null}

      {request.status === 'completed' && accepted ? (
        <RatingCard
          requestId={request.id}
          who={names.get(accepted.provider_id) || 'el proveedor'}
          given={myStars}
          onDone={refresh}
        />
      ) : null}

      {request.status === 'open' && pending.length > 0 ? (
        <>
          <Subtitle>
            {pending.length === 1 ? '1 oferta recibida' : `${pending.length} ofertas recibidas`}
          </Subtitle>
          {pending.map((offer) => (
            <Card key={offer.id}>
              {badges.get(offer.id) ? <Text style={styles.badge}>{badges.get(offer.id)}</Text> : null}
              <View style={styles.offerHeader}>
                <Avatar userId={offer.provider_id} size={52} />
                <Text style={styles.offerName}>{names.get(offer.provider_id) || 'Proveedor'}</Text>
                <Text style={styles.offerAmount}>{formatSoles(offer.amount)}</Text>
              </View>
              <Text style={styles.offerEta}>
                {reputations.get(offer.provider_id) ?? ''}
                {positions.has(offer.provider_id)
                  ? ` · ${formatDistance(distanceKm(positions.get(offer.provider_id)!, request))} de ti`
                  : ''}
              </Text>
              <Text style={styles.offerEta}>Llega en {offer.eta_minutes} min</Text>
              <Text style={styles.offerEta}>Acepta: {payments.get(offer.provider_id) ?? 'Efectivo'}</Text>
              {offer.note ? <Text style={styles.offerNote}>{offer.note}</Text> : null}
              <DocChecks docTypes={documents.get(offer.provider_id) ?? []} checks={relevant} />
              {reviews[offer.provider_id] ? (
                reviews[offer.provider_id].length === 0 ? (
                  <Text style={styles.offerNote}>Aún no tiene opiniones escritas.</Text>
                ) : (
                  reviews[offer.provider_id].map((review, index) => (
                    <Text key={index} style={styles.offerNote}>
                      {'★'.repeat(review.stars)} “{review.comment}”
                    </Text>
                  ))
                )
              ) : (
                <Button
                  label="Ver opiniones de otros choferes"
                  variant="secondary"
                  onPress={() => void loadReviews(offer.provider_id)}
                />
              )}
              <Text style={styles.offerNote}>
                Al aceptar, tú y el proveedor verán el nombre y el celular del otro para coordinar
                por llamada o WhatsApp. El acuerdo y el pago son directos entre ustedes: Automec
                solo los conecta y no hace reembolsos. El servicio se acuerda y se termina dentro de la
                app: quien lo arregla por fuera pierde su cuenta.
              </Text>
              <Button
                label="Aceptar esta oferta"
                onPress={() => void accept(offer.id)}
                loading={busy === offer.id}
                disabled={busy !== null}
              />
            </Card>
          ))}
        </>
      ) : null}

      <RequestDetails request={request} />

      {canCancel ? (
        confirmCancel ? (
          <Card>
            {request.status === 'open' ? (
              <>
                <Text style={styles.statusDetail}>¿Seguro que quieres cancelar la solicitud?</Text>
                <Button label="Sí, cancelar" onPress={() => void cancel()} loading={busy === 'cancel'} />
              </>
            ) : (
              <>
                <Text style={styles.statusDetail}>
                  Ya hay un proveedor en camino. ¿Por qué cancelas? Si te pidió cancelar para cobrarte
                  por fuera de la app, avísanos aquí: a ti no te pasa nada y nos ayudas a sacar a
                  quien hace trampa.
                </Text>
                {CANCEL_REASONS.map((reason) => (
                  <Button
                    key={reason}
                    label={reason}
                    variant="secondary"
                    disabled={busy !== null}
                    onPress={() => void cancel(reason)}
                  />
                ))}
              </>
            )}
            <Button
              label="No, continuar"
              variant="secondary"
              onPress={() => setConfirmCancel(false)}
            />
          </Card>
        ) : (
          <Button
            label="Cancelar solicitud"
            variant="secondary"
            onPress={() => setConfirmCancel(true)}
          />
        )
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  codeLabel: { fontSize: 13, fontWeight: '800', letterSpacing: 0.5, textTransform: 'uppercase', color: Colors.textSecondary },
  code: { fontSize: 44, fontWeight: '800', letterSpacing: 4, color: Colors.primary },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    overflow: 'hidden',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.3,
    color: Colors.primary,
    backgroundColor: Colors.primarySoft,
  },
  person: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  status: { fontSize: 20, fontWeight: '700', color: Colors.text },
  statusDetail: { fontSize: 15, lineHeight: 21, color: Colors.text },
  offerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: Spacing.sm,
  },
  offerName: { flex: 1, fontSize: 17, fontWeight: '700', color: Colors.text },
  offerAmount: { fontSize: 20, fontWeight: '800', color: Colors.primary },
  offerEta: { fontSize: 15, color: Colors.text },
  offerNote: { fontSize: 14, lineHeight: 20, color: Colors.textSecondary },
});

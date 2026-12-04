import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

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
import { Colors, Spacing } from '@/constants/theme';
import { DRIVER_STATUS, formatSoles } from '@/lib/format';
import { unwrap, usePolling } from '@/lib/polling';
import { useServiceTypes } from '@/lib/services';
import { supabase } from '@/lib/supabase';
import type { Offer, ServiceRequest } from '@/lib/types';

type Contact = { full_name: string; phone: string };

export default function DriverRequest() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { services } = useServiceTypes();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);

  const { data, failed, refresh } = usePolling(async () => {
    const request = unwrap(
      await supabase.from('service_requests').select('*').eq('id', id).maybeSingle(),
    ) as ServiceRequest;
    const offers = unwrap(
      await supabase.from('offers').select('*').eq('request_id', id).order('amount'),
    ) as Offer[];

    const names = new Map<string, string>();
    if (offers.length > 0) {
      const providers = unwrap(
        await supabase
          .from('providers')
          .select('id, business_name')
          .in(
            'id',
            offers.map((offer) => offer.provider_id),
          ),
      ) as { id: string; business_name: string }[];
      for (const provider of providers) names.set(provider.id, provider.business_name);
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
    return { request, offers, names, accepted, contact };
  });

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

  const { request, offers, names, accepted, contact } = data;
  const service = services?.find((item) => item.id === request.service_type_id);
  const pending = offers.filter((offer) => offer.status === 'pending');
  const canCancel = ['open', 'accepted', 'en_route'].includes(request.status);

  async function accept(offerId: string) {
    setBusy(offerId);
    setError(null);
    const { error: rpcError } = await supabase.rpc('accept_offer', { offer: offerId });
    setBusy(null);
    if (rpcError) setError('No se pudo aceptar la oferta. Puede que ya no esté disponible.');
    refresh();
  }

  async function cancel() {
    setBusy('cancel');
    setError(null);
    const { error: rpcError } = await supabase.rpc('cancel_request', { request: id });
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
        <Text style={styles.status}>{DRIVER_STATUS[request.status]}</Text>
        {request.status === 'open' ? (
          <Text style={styles.statusDetail}>
            {pending.length === 0
              ? 'Avisamos a los proveedores cercanos. Las ofertas aparecerán aquí.'
              : 'Compara y elige la oferta que prefieras.'}
          </Text>
        ) : null}
        {request.status === 'completed' && accepted ? (
          <Text style={styles.statusDetail}>
            Paga {formatSoles(accepted.amount)} en efectivo al proveedor.
          </Text>
        ) : null}
      </Card>

      {error ? <ErrorText>{error}</ErrorText> : null}
      {failed ? <ErrorText>Sin conexión. Mostrando la última información.</ErrorText> : null}

      {accepted ? (
        <Card>
          <Text style={styles.offerName}>{names.get(accepted.provider_id) || 'Proveedor'}</Text>
          <Detail label="Monto acordado" value={formatSoles(accepted.amount)} />
          <Detail label="Llegada estimada" value={`${accepted.eta_minutes} min`} />
          <Detail label="Atiende" value={contact?.full_name ?? ''} />
          <Detail label="Nota" value={accepted.note} />
          {contact?.phone && request.status !== 'completed' && request.status !== 'cancelled' ? (
            <Button
              label={`Llamar al ${contact.phone}`}
              variant="secondary"
              onPress={() => void Linking.openURL(`tel:${contact.phone}`)}
            />
          ) : null}
        </Card>
      ) : null}

      {request.status === 'open' && pending.length > 0 ? (
        <>
          <Subtitle>
            {pending.length === 1 ? '1 oferta recibida' : `${pending.length} ofertas recibidas`}
          </Subtitle>
          {pending.map((offer) => (
            <Card key={offer.id}>
              <View style={styles.offerHeader}>
                <Text style={styles.offerName}>{names.get(offer.provider_id) || 'Proveedor'}</Text>
                <Text style={styles.offerAmount}>{formatSoles(offer.amount)}</Text>
              </View>
              <Text style={styles.offerEta}>Llega en {offer.eta_minutes} min</Text>
              {offer.note ? <Text style={styles.offerNote}>{offer.note}</Text> : null}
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

      <Card>
        <Detail label="Referencia" value={request.address} />
        <Detail label="Vehículo" value={request.vehicle} />
        <Detail label="Qué pasó" value={request.description} />
      </Card>

      {canCancel ? (
        confirmCancel ? (
          <Card>
            <Text style={styles.statusDetail}>¿Seguro que quieres cancelar la solicitud?</Text>
            <Button label="Sí, cancelar" onPress={() => void cancel()} loading={busy === 'cancel'} />
            <Button label="No, continuar" variant="secondary" onPress={() => setConfirmCancel(false)} />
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

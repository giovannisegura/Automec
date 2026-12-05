import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import {
  BackLink,
  Button,
  Card,
  Detail,
  ErrorText,
  Field,
  LoadingScreen,
  Screen,
  Title,
} from '@/components/ui';
import { KeepAwake } from '@/components/keep-awake';
import { Avatar } from '@/components/avatar';
import { Chat } from '@/components/chat';
import { DocChecks } from '@/components/checks';
import { Choice } from '@/components/choice';
import { MapView } from '@/components/map-view';
import { RatingCard, ratingSummary } from '@/components/rating';
import { RequestDetails } from '@/components/request-details';
import { SafetyCard } from '@/components/safety';
import { StatusSteps } from '@/components/status-steps';
import { Colors } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { PAY_METHODS, payMethodLabel, type PayMethod } from '@/lib/payments';
import {
  directionsUrl,
  distanceKm,
  formatDistance,
  formatSoles,
  minutesAgo,
  PROVIDER_STATUS,
  whatsappUrl,
} from '@/lib/format';
import type { MapMarker } from '@/lib/map-html';
import { useRoute } from '@/lib/route';
import { driverChecks, providerDeclaration } from '@/lib/service-forms';
import { unwrap, usePolling } from '@/lib/polling';
import { useServiceTypes } from '@/lib/services';
import { supabase } from '@/lib/supabase';
import { useProviderLocation } from '@/lib/tracking';
import type { Offer, RequestStatus, ServiceRequest } from '@/lib/types';

type Contact = { full_name: string; phone: string };
type Loaded = {
  request: ServiceRequest | null;
  myOffer: Offer | null;
  driver: Contact | null;
  myStars: number | null;
  /** Checks de documentos del chofer (sin nombre ni celular). */
  driverDocs: string[];
  /** Calificación del chofer, o '' si aún no hay datos. */
  driverRating: string;
};

/** Siguiente paso que puede dar el proveedor elegido en cada estado. */
const NEXT_STEP: Partial<Record<RequestStatus, { status: RequestStatus; label: string }>> = {
  accepted: { status: 'en_route', label: 'Voy en camino' },
  en_route: { status: 'in_progress', label: 'Llegué, empiezo a trabajar' },
  in_progress: { status: 'completed', label: 'Trabajo terminado' },
};

export default function ProviderRequest() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, profile } = useAuth();
  const userId = session?.user.id ?? '';
  const { services } = useServiceTypes();

  const [amount, setAmount] = useState('');
  const [eta, setEta] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [paidWith, setPaidWith] = useState<PayMethod>('cash');
  const [code, setCode] = useState('');
  const [confirmRelease, setConfirmRelease] = useState(false);
  const [declared, setDeclared] = useState(false);
  const [pricing, setPricing] = useState(false);
  const [newAmount, setNewAmount] = useState('');
  const [reason, setReason] = useState('');

  const { data, failed, refresh } = usePolling(async (): Promise<Loaded> => {
    const result = await supabase.from('service_requests').select('*').eq('id', id).maybeSingle();
    if (result.error) throw result.error;
    const request = result.data as ServiceRequest | null;
    if (!request) return { request: null, myOffer: null, driver: null, myStars: null, driverDocs: [], driverRating: '' };

    const offers = unwrap(
      await supabase.from('offers').select('*').eq('request_id', id).eq('provider_id', userId),
    ) as Offer[];
    const myOffer = offers[0] ?? null;

    // Los datos del chofer solo se ven si eligió mi oferta.
    let driver: Contact | null = null;
    if (myOffer?.status === 'accepted') {
      const profile = await supabase
        .from('profiles')
        .select('full_name, phone')
        .eq('id', request.driver_id)
        .maybeSingle();
      driver = (profile.data as Contact | null) ?? null;
    }

    let myStars: number | null = null;
    if (myOffer?.status === 'accepted' && request.status === 'completed') {
      const rating = await supabase
        .from('ratings')
        .select('stars')
        .eq('request_id', id)
        .eq('rater_id', userId)
        .maybeSingle();
      myStars = (rating.data as { stars: number } | null)?.stars ?? null;
    }
    // Antes de ofertar solo veo su foto y qué documentos presentó.
    const card = await supabase.rpc('request_driver_card', { request: id });
    const row = (
      card.data as { doc_types: string[]; rating_avg?: number | null; rating_count?: number }[] | null
    )?.[0];
    const driverDocs = row?.doc_types ?? [];
    const driverRating = row?.rating_count ? ratingSummary(row.rating_avg ?? null, row.rating_count) : '';
    return { request, myOffer, driver, myStars, driverDocs, driverRating };
  });

  // Mi ubicación se comparte con el chofer solo si eligió mi oferta y aún no llego.
  const chosen = data?.myOffer?.status === 'accepted';
  const status = data?.request?.status;
  const myCoords = useProviderLocation({
    userId,
    watch: status !== undefined && status !== 'completed' && status !== 'cancelled',
    share: chosen && (status === 'accepted' || status === 'en_route'),
  });

  // Trayecto hasta el chofer, mientras el servicio no haya terminado.
  const route = useRoute(
    status === 'open' || status === 'accepted' || status === 'en_route' ? myCoords : null,
    data?.request ?? null,
  );

  if (!data) {
    if (!failed) return <LoadingScreen />;
    return (
      <Screen>
        <BackLink />
        <ErrorText>No pudimos cargar la solicitud. Revisa tu conexión.</ErrorText>
        <Button label="Reintentar" onPress={refresh} />
      </Screen>
    );
  }

  const { request, myOffer, driver, myStars, driverDocs, driverRating } = data;
  if (!request) {
    return (
      <Screen>
        <BackLink />
        <Title>Solicitud no disponible</Title>
        <Text style={styles.text}>El chofer la canceló o ya eligió otra oferta.</Text>
      </Screen>
    );
  }

  const service = services?.find((item) => item.id === request.service_type_id);
  const mine = myOffer?.status === 'accepted';
  const nextStep = mine ? NEXT_STEP[request.status] : undefined;
  const finished = request.status === 'completed' || request.status === 'cancelled';
  const markers: MapMarker[] = [
    {
      id: 'driver',
      emoji: '📍',
      label: 'Chofer',
      lat: request.lat,
      lng: request.lng,
    },
  ];
  if (myCoords) markers.push({ id: 'me', emoji: '🚚', label: 'Tú', ...myCoords });

  async function sendOffer() {
    if (profile && !profile.photo_path) {
      setError('Para enviar ofertas primero sube tu foto: vuelve al inicio y toca "Subir mi foto".');
      return;
    }
    const declaration = providerDeclaration(data?.request?.service_type_id ?? '');
    if (!declared) {
      setError('Para ofertar debes aceptar la declaración.');
      return;
    }
    const value = Number(amount.replace(',', '.'));
    const minutes = Number(eta);
    if (!Number.isFinite(value) || value <= 0 || value > 99999) {
      setError('Escribe el monto en soles, por ejemplo 80.');
      return;
    }
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 600) {
      setError('Escribe en cuántos minutos llegas, por ejemplo 20.');
      return;
    }
    setBusy(true);
    setError(null);
    // Se guarda mi posición para que el chofer vea a qué distancia estoy al comparar ofertas.
    if (myCoords) {
      await supabase
        .from('providers')
        .update({
          lat: myCoords.lat,
          lng: myCoords.lng,
          location_updated_at: new Date().toISOString(),
        })
        .eq('id', userId);
    }
    const { error: insertError } = await supabase.from('offers').insert({
      request_id: id,
      provider_id: userId,
      amount: Math.round(value * 100) / 100,
      eta_minutes: minutes,
      note: note.trim(),
      declaration,
    });
    setBusy(false);
    if (insertError) {
      setError(
        insertError.code === '23505'
          ? 'Ya enviaste una oferta para esta solicitud.'
          : insertError.message.includes('SIN_TELEFONOS')
            ? 'No escribas números de teléfono en la nota: el contacto se comparte solo cuando el chofer acepta tu oferta.'
            : insertError.code === '42501'
              ? 'No puedes ofertar en esta solicitud. Revisa que hayas subido tu foto y la foto de tu DNI en "Mis documentos".'
              : 'No se pudo enviar la oferta. Puede que la solicitud ya no esté abierta.',
      );
    }
    refresh();
  }

  // Llegué: se confirma con el código que me dice el chofer (o declaro que no lo tiene).
  async function arrive(withCode: boolean) {
    if (withCode && code.length !== 4) {
      setError('Pídele al chofer su código de 4 números y escríbelo.');
      return;
    }
    setBusy(true);
    setError(null);
    const { error: rpcError } = await supabase.rpc(
      'start_work',
      withCode ? { request: id, arrival_code: code } : { request: id },
    );
    setBusy(false);
    if (rpcError) {
      setError(
        rpcError.message.includes('CODIGO_INCORRECTO')
          ? 'Ese código no coincide. Pídeselo de nuevo al chofer.'
          : 'No se pudo actualizar el estado. Puede que el chofer haya cancelado.',
      );
    }
    refresh();
  }

  // Retiro mi oferta mientras el chofer aún no la acepta; puedo enviar otra.
  async function withdraw() {
    if (!myOffer) return;
    setBusy(true);
    setError(null);
    const { error: rpcError } = await supabase.rpc('withdraw_offer', { offer: myOffer.id });
    setBusy(false);
    if (rpcError) setError('No se pudo retirar la oferta. Puede que el chofer ya la haya aceptado.');
    refresh();
  }

  // No puedo llegar: la solicitud vuelve a abrirse para que el chofer elija a otro.
  async function release() {
    setBusy(true);
    setError(null);
    const { error: rpcError } = await supabase.rpc('provider_release', { request: id });
    setBusy(false);
    setConfirmRelease(false);
    if (rpcError) setError('No se pudo liberar el trabajo. Llama al chofer para avisarle.');
    refresh();
  }

  // Al revisar el vehículo el problema era otro: propongo un precio nuevo y el chofer decide.
  async function proposePrice() {
    const value = Number(newAmount.replace(',', '.'));
    if (!Number.isFinite(value) || value <= 0 || value > 99999) {
      setError('Escribe el precio nuevo en soles, por ejemplo 120.');
      return;
    }
    if (reason.trim().length < 5) {
      setError('Explica en pocas palabras por qué cambia el precio.');
      return;
    }
    setBusy(true);
    setError(null);
    const { error: rpcError } = await supabase.rpc('propose_price', {
      request: id,
      new_amount: Math.round(value * 100) / 100,
      why: reason.trim(),
    });
    setBusy(false);
    if (rpcError) {
      setError('No se pudo enviar la propuesta. Inténtalo de nuevo.');
      return;
    }
    setPricing(false);
    setNewAmount('');
    setReason('');
    refresh();
  }

  async function advance(status: RequestStatus) {
    setBusy(true);
    setError(null);
    if (status === 'completed') {
      // Queda anotado con qué pagó el chofer.
      await supabase.rpc('set_payment_method', { request: id, method: paidWith });
    }
    const { error: rpcError } = await supabase.rpc('advance_request', {
      request: id,
      new_status: status,
    });
    setBusy(false);
    if (rpcError) setError('No se pudo actualizar el estado. Puede que el chofer haya cancelado.');
    refresh();
  }

  return (
    <Screen>
      {mine && (request.status === 'accepted' || request.status === 'en_route') ? <KeepAwake /> : null}
      <BackLink />
      <Title>{service ? `${service.icon} ${service.name}` : 'Solicitud'}</Title>

      {mine ? (
        <Card highlight>
          <Text style={styles.status}>
            {request.expired ? 'La solicitud venció' : PROVIDER_STATUS[request.status]}
          </Text>
          <StatusSteps status={request.status} />
          <Detail label="Monto acordado" value={formatSoles(myOffer.amount)} />
          {request.status === 'completed' ? (
            <Text style={styles.text}>
              Cobraste {formatSoles(myOffer.amount)}
              {request.payment_method ? ` (${payMethodLabel(request.payment_method)})` : ''}.
            </Text>
          ) : null}
        </Card>
      ) : myOffer ? (
        <Card highlight>
          <Text style={styles.status}>
            {myOffer.status === 'pending'
              ? 'Oferta enviada'
              : myOffer.status === 'withdrawn'
                ? 'Liberaste este trabajo'
                : 'El chofer no eligió tu oferta'}
          </Text>
          <Text style={styles.text}>
            {formatSoles(myOffer.amount)} · llegada en {myOffer.eta_minutes} min
            {myOffer.status === 'pending' ? '. Esperando la respuesta del chofer.' : ''}
          </Text>
          {myOffer.status === 'pending' && request.status === 'open' ? (
            <Button
              label="Retirar mi oferta"
              variant="secondary"
              loading={busy}
              onPress={() => void withdraw()}
            />
          ) : null}
        </Card>
      ) : null}

      {failed ? <ErrorText>Sin conexión. Mostrando la última información.</ErrorText> : null}

      {mine && request.status === 'completed' ? (
        <RatingCard
          requestId={request.id}
          who={driver?.full_name.split(' ')[0] || 'el chofer'}
          given={myStars}
          onDone={refresh}
        />
      ) : null}

      {!finished ? <MapView markers={markers} route={route} /> : null}
      {__DEV__ && route?.problem ? <ErrorText>Ruta por calles: {route.problem}</ErrorText> : null}

      <Card>
        <Detail
          label="Distancia"
          value={
            myCoords && !finished
              ? formatDistance(route?.km ?? distanceKm(myCoords, request)) +
                (route?.minutes ? ` · unos ${route.minutes} min` : '')
              : ''
          }
        />
        <Detail label="Solicitado" value={minutesAgo(request.created_at)} />
        {!finished ? (
          <Button
            label="Cómo llegar (Google Maps)"
            variant="secondary"
            onPress={() => void Linking.openURL(directionsUrl(request))}
          />
        ) : null}
        {mine && !finished ? (
          <Text style={styles.note}>
            Si sales a Google Maps, vuelve a Automec de rato en rato: tu ubicación solo se actualiza
            para el chofer con esta pantalla abierta.
          </Text>
        ) : null}
      </Card>

      <RequestDetails request={request} />

      {!mine && !finished ? (
        <Card>
          <View style={styles.person}>
            <Avatar userId={request.driver_id} size={72} />
            <View style={styles.personText}>
              <Text style={styles.who}>Quién pide ayuda</Text>
              <Text style={styles.rating}>{driverRating || 'Aún sin calificaciones'}</Text>
              <Text style={styles.text}>
                Mira su foto y verifica qué documentos tiene validados antes de ofertar. Tú decides si lo
                atiendes.
              </Text>
            </View>
          </View>
          <DocChecks docTypes={driverDocs} checks={driverChecks(request.service_type_id)} />
          {['locksmith', 'tow', 'driver'].includes(request.service_type_id) ? (
            <Text style={styles.warning}>
              {driverDocs.includes('vehicle_card')
                ? 'Tiene validada su tarjeta de propiedad. Igual pídele su DNI al llegar.'
                : '⚠️ No tiene validada su tarjeta de propiedad. Antes de abrir, mover o conducir el vehículo, pídele que demuestre que es suyo (tarjeta de propiedad y DNI). Si no puede, no continúes.'}
            </Text>
          ) : null}
        </Card>
      ) : null}

      {mine && driver ? (
        <Card>
          <View style={styles.person}>
            <Avatar userId={request.driver_id} size={72} />
            <View style={styles.personText}>
              <Detail label="Chofer" value={driver.full_name} />
            </View>
          </View>
          {!finished ? <DocChecks docTypes={driverDocs} checks={driverChecks(request.service_type_id)} /> : null}
          {driver.phone && request.status !== 'completed' && request.status !== 'cancelled' ? (
            <Button
              label={`Llamar al ${driver.phone}`}
              variant="secondary"
              onPress={() => void Linking.openURL(`tel:${driver.phone}`)}
            />
          ) : null}
          {driver.phone && request.status !== 'completed' && request.status !== 'cancelled' ? (
            <Button
              label="Escribir por WhatsApp"
              variant="secondary"
              onPress={() => void Linking.openURL(whatsappUrl(driver.phone))}
            />
          ) : null}
        </Card>
      ) : null}

      {mine && request.status !== 'cancelled' ? (
        <Chat requestId={request.id} userId={userId} who="chofer" active={!finished} />
      ) : null}

      {mine && request.status !== 'cancelled' ? (
        <SafetyCard requestId={request.id} who="chofer" active={!finished} />
      ) : null}

      {!myOffer && request.status === 'open' ? (
        <>
          <Field
            label="Tu precio (S/)"
            value={amount}
            onChangeText={(text) => setAmount(text.replace(/[^\d.,]/g, ''))}
            keyboardType="decimal-pad"
            placeholder="Ej. 80"
          />
          <Field
            label="¿En cuántos minutos llegas?"
            value={eta}
            onChangeText={(text) => setEta(text.replace(/\D/g, '').slice(0, 3))}
            keyboardType="number-pad"
            placeholder="Ej. 20"
          />
          <Field
            label="Nota para el chofer (opcional)"
            value={note}
            onChangeText={setNote}
            placeholder="Ej. Incluye traslado hasta 10 km"
            multiline
          />
          <Card highlight>
            <Text style={styles.note}>{providerDeclaration(request.service_type_id)}</Text>
            <Choice
              options={[{ id: 'yes', label: 'Acepto esta declaración' }]}
              selected={declared ? ['yes'] : []}
              onToggle={() => setDeclared((value) => !value)}
            />
            <Text style={styles.note}>
              Si el chofer acepta tu oferta, cada uno verá el nombre y el celular del otro para
              coordinar por llamada o WhatsApp.
            </Text>
          </Card>
        </>
      ) : null}

      {error ? <ErrorText>{error}</ErrorText> : null}

      {!myOffer && request.status === 'open' ? (
        <Button label="Enviar oferta" onPress={() => void sendOffer()} loading={busy} />
      ) : null}

      {mine && request.status === 'in_progress' && myOffer ? (
        request.proposed_amount ? (
          <Card>
            <Text style={styles.who}>Propusiste {formatSoles(request.proposed_amount)}</Text>
            <Text style={styles.text}>Esperando que el chofer lo acepte. Mientras tanto vale el precio acordado.</Text>
          </Card>
        ) : pricing ? (
          <Card>
            <Text style={styles.who}>Proponer otro precio</Text>
            <Text style={styles.text}>
              Úsalo solo si al revisar el vehículo el trabajo resultó distinto. El chofer debe aceptarlo.
            </Text>
            <Field
              label="Precio nuevo (S/)"
              value={newAmount}
              onChangeText={(text) => setNewAmount(text.replace(/[^\d.,]/g, ''))}
              keyboardType="decimal-pad"
              placeholder="Ej. 120"
            />
            <Field
              label="¿Por qué cambia?"
              value={reason}
              onChangeText={(text) => setReason(text.slice(0, 300))}
              placeholder="Ej. Además hay que cambiar el borne de la batería"
              multiline
            />
            <Button label="Enviar propuesta" loading={busy} onPress={() => void proposePrice()} />
            <Button label="Cancelar" variant="secondary" onPress={() => setPricing(false)} />
          </Card>
        ) : (
          <Button label="El trabajo es distinto: proponer otro precio" variant="secondary" onPress={() => setPricing(true)} />
        )
      ) : null}

      {nextStep?.status === 'completed' && myOffer ? (
        <Card>
          <Text style={styles.who}>¿Cómo te pagó el chofer?</Text>
          <Text style={styles.text}>Cobra {formatSoles(myOffer.amount)} antes de marcar el trabajo como terminado.</Text>
          <Choice options={PAY_METHODS} selected={[paidWith]} onToggle={setPaidWith} />
        </Card>
      ) : null}

      {nextStep?.status === 'in_progress' ? (
        <>
          <Field
            label="Código de llegada (te lo dice el chofer)"
            value={code}
            onChangeText={(text) => setCode(text.replace(/\D/g, '').slice(0, 4))}
            keyboardType="number-pad"
            placeholder="4 números"
          />
          <Button label={nextStep.label} onPress={() => void arrive(true)} loading={busy} />
          <Button
            label="El chofer no tiene su código"
            variant="secondary"
            disabled={busy}
            onPress={() => void arrive(false)}
          />
        </>
      ) : nextStep ? (
        <Button
          label={nextStep.label}
          onPress={() => void advance(nextStep.status)}
          loading={busy}
        />
      ) : null}

      {mine && (request.status === 'accepted' || request.status === 'en_route') ? (
        confirmRelease ? (
          <Card>
            <Text style={styles.text}>
              ¿Seguro que no puedes llegar? La solicitud volverá a abrirse para que el chofer elija a
              otro proveedor. Hazlo solo si de verdad no puedes: queda registrado.
            </Text>
            <Button label="Sí, no puedo llegar" loading={busy} onPress={() => void release()} />
            <Button label="Sí puedo, continuar" variant="secondary" onPress={() => setConfirmRelease(false)} />
          </Card>
        ) : (
          <Button label="No puedo llegar" variant="secondary" onPress={() => setConfirmRelease(true)} />
        )
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  person: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  personText: { flex: 1, gap: 4 },
  who: { fontSize: 17, fontWeight: '800', color: Colors.text },
  rating: { fontSize: 14, fontWeight: '700', color: Colors.warning },
  status: { fontSize: 20, fontWeight: '700', color: Colors.text },
  text: { fontSize: 15, lineHeight: 21, color: Colors.text },
  note: { fontSize: 13, lineHeight: 19, color: Colors.textSecondary },
  warning: { fontSize: 14, lineHeight: 20, fontWeight: '700', color: Colors.warning },
});

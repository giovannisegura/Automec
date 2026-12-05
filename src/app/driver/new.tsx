import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import {
  BackLink,
  Button,
  Card,
  ErrorText,
  Field,
  LoadingScreen,
  Screen,
  Subtitle,
  Title,
} from '@/components/ui';
import { MapView } from '@/components/map-view';
import { Colors } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { getCurrentCoords } from '@/lib/location';
import { useServiceTypes } from '@/lib/services';
import { supabase } from '@/lib/supabase';
import type { Coords } from '@/lib/types';

const VEHICLE_KEY = 'automec.vehiculo';

type LocationState =
  | { kind: 'loading' }
  | { kind: 'ready'; coords: Coords }
  | { kind: 'error'; message: string };

export default function NewRequest() {
  const { service: serviceId } = useLocalSearchParams<{ service: string }>();
  const { session, profile } = useAuth();
  const { services, failed } = useServiceTypes();

  const [location, setLocation] = useState<LocationState>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  // Posición inicial del mapa; después la persona lo mueve para ajustar el pin.
  const [pin, setPin] = useState<Coords | null>(null);
  const [address, setAddress] = useState('');
  const [vehicle, setVehicle] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getCurrentCoords()
      .then((coords) => {
        if (cancelled) return;
        setPin(coords);
        setLocation({ kind: 'ready', coords });
      })
      .catch((reason: Error) => {
        if (!cancelled) setLocation({ kind: 'error', message: reason.message });
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  // Recuerda el vehículo de la última vez para no escribirlo de nuevo.
  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(VEHICLE_KEY)
      .then((saved) => {
        if (saved && !cancelled) setVehicle((current) => current || saved);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  if (!services && !failed) return <LoadingScreen />;
  const service = services?.find((item) => item.id === serviceId);

  if (!service) {
    return (
      <Screen>
        <BackLink />
        <ErrorText>No encontramos ese servicio. Vuelve e inténtalo de nuevo.</ErrorText>
      </Screen>
    );
  }

  if (profile && !profile.photo_path) {
    return (
      <Screen>
        <BackLink />
        <Title>Primero, tu foto</Title>
        <Subtitle>
          Para pedir ayuda necesitas una foto tuya. Así quien vaya a auxiliarte podrá reconocerte, y
          tú verás la suya. Se hace una sola vez.
        </Subtitle>
        <Button label="Subir mi foto" onPress={() => router.push('/photo')} />
      </Screen>
    );
  }

  async function submit() {
    if (location.kind !== 'ready' || !session || !service) return;
    if (address.trim().length < 5) {
      setError('Escribe una referencia para que te encuentren (calle, cruce o lugar conocido).');
      return;
    }
    setBusy(true);
    setError(null);
    const { data, error: insertError } = await supabase
      .from('service_requests')
      .insert({
        driver_id: session.user.id,
        service_type_id: service.id,
        lat: location.coords.lat,
        lng: location.coords.lng,
        address: address.trim(),
        vehicle: vehicle.trim(),
        description: description.trim(),
      })
      .select('id')
      .single();
    setBusy(false);
    if (insertError || !data) {
      setError(
        insertError?.code === '23505'
          ? 'Ya tienes una solicitud en curso. Vuelve al inicio para verla.'
          : insertError?.code === '42501'
            ? 'Para pedir ayuda primero sube tu foto en "Mi cuenta".'
          : 'No pudimos enviar tu solicitud. Revisa tu conexión e inténtalo de nuevo.',
      );
      return;
    }
    if (vehicle.trim()) void AsyncStorage.setItem(VEHICLE_KEY, vehicle.trim()).catch(() => undefined);
    router.replace({ pathname: '/driver/request/[id]', params: { id: data.id as string } });
  }

  return (
    <Screen>
      <BackLink />
      <Title>
        {service.icon} {service.name}
      </Title>
      <Subtitle>Cuéntanos dónde estás y qué pasó. Los proveedores cercanos te enviarán ofertas.</Subtitle>

      <Card>
        {location.kind === 'loading' ? (
          <Text style={styles.locationText}>Obteniendo tu ubicación…</Text>
        ) : location.kind === 'ready' && pin ? (
          <>
            <Text style={[styles.locationText, styles.locationOk]}>✓ Ubicación obtenida</Text>
            <MapView
              markers={[{ id: 'me', emoji: '📍', label: 'Tu ubicación', draggable: true, ...pin }]}
              onMove={(coords) => setLocation({ kind: 'ready', coords })}
              height={320}
            />
            <Text style={styles.hint}>Arrastra el pin rojo con un dedo, o toca el punto exacto donde estás. Con dos dedos acercas o alejas el mapa.</Text>
          </>
        ) : location.kind === 'error' ? (
          <>
            <ErrorText>{location.message}</ErrorText>
            <Button
              label="Intentar de nuevo"
              variant="secondary"
              onPress={() => {
                setLocation({ kind: 'loading' });
                setAttempt((n) => n + 1);
              }}
            />
          </>
        ) : null}
      </Card>

      <Field
        label="Referencia de dónde estás"
        value={address}
        onChangeText={setAddress}
        placeholder="Ej. Av. Javier Prado cdra. 5, frente al grifo"
      />
      <Field
        label="Tu vehículo (opcional)"
        value={vehicle}
        onChangeText={setVehicle}
        placeholder="Ej. Toyota Yaris gris, placa ABC-123"
      />
      <Field
        label="¿Qué pasó? (opcional)"
        value={description}
        onChangeText={setDescription}
        placeholder="Ej. No enciende, se escucha un clic al girar la llave"
        multiline
      />

      {error ? <ErrorText>{error}</ErrorText> : null}

      <Button
        label="Pedir ayuda"
        onPress={() => void submit()}
        loading={busy}
        disabled={location.kind !== 'ready'}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  locationText: { fontSize: 15, color: Colors.text },
  locationOk: { color: Colors.success, fontWeight: '600' },
  hint: { fontSize: 13, color: Colors.textSecondary },
});

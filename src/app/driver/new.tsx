import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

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
import { Choice } from '@/components/choice';
import { MapView } from '@/components/map-view';
import { Colors } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { formatSoles } from '@/lib/format';
import { getCurrentCoords } from '@/lib/location';
import { uploadRequestPhoto } from '@/lib/request-photo';
import { buildDetails, driverDeclaration, missingAnswer, QUESTIONS, SERVICE_NOTICE } from '@/lib/service-forms';
import { useServiceTypes } from '@/lib/services';
import { supabase } from '@/lib/supabase';
import type { Coords } from '@/lib/types';

const VEHICLE_KEY = 'automec.vehiculo';
/** Los últimos vehículos usados, para elegirlos con un toque. */
const VEHICLES_KEY = 'automec.vehiculos';

type Market = { available: number | null; low: number | null; high: number | null };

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
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [photo, setPhoto] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [garage, setGarage] = useState<string[]>([]);
  const [declared, setDeclared] = useState(false);
  const [market, setMarket] = useState<Market | null>(null);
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
    AsyncStorage.multiGet([VEHICLES_KEY, VEHICLE_KEY])
      .then(([[, list], [, last]]) => {
        if (cancelled) return;
        let saved: string[] = [];
        try {
          saved = (JSON.parse(list ?? '[]') as string[]).filter((item) => typeof item === 'string');
        } catch {
          saved = [];
        }
        if (saved.length === 0 && last) saved = [last];
        setGarage(saved);
        if (saved[0]) setVehicle((current) => current || saved[0]);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  // Cuántos proveedores hay ahora y cuánto se suele pagar por este servicio.
  useEffect(() => {
    if (!serviceId) return;
    let cancelled = false;
    void Promise.all([
      supabase.rpc('providers_available', { service: serviceId }),
      supabase.rpc('price_reference', { service: serviceId }),
    ]).then(([count, price]) => {
      if (cancelled) return;
      const range = (price.data as { low: number; high: number }[] | null)?.[0];
      setMarket({
        available: typeof count.data === 'number' ? count.data : null,
        low: range ? Number(range.low) : null,
        high: range ? Number(range.high) : null,
      });
    });
    return () => {
      cancelled = true;
    };
  }, [serviceId]);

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

  if (profile && !profile.doc_types?.includes('dni_front')) {
    return (
      <Screen>
        <BackLink />
        <Title>Primero, la foto de tu DNI</Title>
        <Subtitle>
          Para pedir ayuda necesitamos una foto del frente de tu DNI. Así comprobamos que eres tú y
          cuidamos a todos de estafas. Solo la ve Automec, nunca el proveedor. Se hace una sola vez.
        </Subtitle>
        <Button label="Subir mi DNI" onPress={() => router.push('/driver/documents')} />
      </Screen>
    );
  }

  const questions = QUESTIONS[service.id] ?? [];

  async function takePhoto(source: 'camera' | 'library') {
    setError(null);
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7 };
    let result: ImagePicker.ImagePickerResult;
    if (source === 'camera') {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        setError('Necesitamos permiso para usar la cámara. Actívalo en los ajustes del teléfono.');
        return;
      }
      result = await ImagePicker.launchCameraAsync(options);
    } else {
      result = await ImagePicker.launchImageLibraryAsync(options);
    }
    if (!result.canceled && result.assets[0]) setPhoto(result.assets[0]);
  }

  async function submit() {
    if (location.kind !== 'ready' || !session || !service) return;
    const missing = missingAnswer(service.id, answers);
    if (missing) {
      setError(`Falta responder: ${missing.label}`);
      return;
    }
    if (!declared) {
      setError('Para pedir el servicio debes aceptar la declaración.');
      return;
    }
    if (address.trim().length < 5) {
      setError('Escribe una referencia para que te encuentren (calle, cruce o lugar conocido).');
      return;
    }
    setBusy(true);
    setError(null);
    // La foto es una ayuda: si no sube, la solicitud sale igual.
    let photoPath: string | null = null;
    if (photo) photoPath = await uploadRequestPhoto(session.user.id, photo).catch(() => null);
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
        details: buildDetails(service.id, answers),
        declaration: driverDeclaration(service.id),
        ...(photoPath ? { photo_path: photoPath } : {}),
      })
      .select('id')
      .single();
    setBusy(false);
    if (insertError || !data) {
      setError(
        insertError?.code === '23505'
          ? 'Ya tienes una solicitud en curso. Vuelve al inicio para verla.'
          : insertError?.code === '42501'
            ? 'Para pedir ayuda primero sube tu foto y la foto de tu DNI.'
            : insertError?.message.includes('SIN_TELEFONOS')
              ? 'No escribas números de teléfono en la solicitud: el contacto se comparte solo cuando aceptas una oferta.'
          : 'No pudimos enviar tu solicitud. Revisa tu conexión e inténtalo de nuevo.',
      );
      return;
    }
    if (vehicle.trim()) {
      const next = [vehicle.trim(), ...garage.filter((item) => item !== vehicle.trim())].slice(0, 3);
      void AsyncStorage.setItem(VEHICLES_KEY, JSON.stringify(next)).catch(() => undefined);
    }
    router.replace({ pathname: '/driver/request/[id]', params: { id: data.id as string } });
  }

  return (
    <Screen>
      <BackLink />
      <Title>
        {service.icon} {service.name}
      </Title>
      <Subtitle>Cuéntanos dónde estás y qué pasó. Los proveedores cercanos te enviarán ofertas.</Subtitle>

      {market && (market.available !== null || market.low !== null) ? (
        <Card highlight={market.available === 0}>
          {market.available !== null ? (
            <Text style={styles.locationText}>
              {market.available === 0
                ? 'Ahora mismo no hay proveedores activos de este servicio. Puedes pedirlo igual: les avisaremos apenas se conecten.'
                : market.available === 1
                  ? 'Hay 1 proveedor activo de este servicio.'
                  : `Hay ${market.available} proveedores activos de este servicio.`}
            </Text>
          ) : null}
          {market.low !== null && market.high !== null ? (
            <Text style={styles.hint}>
              Precio referencial: entre {formatSoles(market.low)} y {formatSoles(market.high)}, según
              servicios ya realizados. Cada caso puede variar.
            </Text>
          ) : null}
        </Card>
      ) : null}

      {SERVICE_NOTICE[service.id] ? (
        <Card>
          <Text style={styles.hint}>ℹ️ {SERVICE_NOTICE[service.id]}</Text>
        </Card>
      ) : null}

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

      {questions.map((question) =>
        question.options ? (
          <View key={question.key} style={styles.question}>
            <Text style={styles.questionLabel}>{question.label}</Text>
            <Choice
              options={question.options.map((option) => ({ id: option, label: option }))}
              selected={answers[question.key] ? [answers[question.key]] : []}
              onToggle={(value) => setAnswers((current) => ({ ...current, [question.key]: value }))}
            />
          </View>
        ) : (
          <Field
            key={question.key}
            label={question.label}
            value={answers[question.key] ?? ''}
            onChangeText={(value) => setAnswers((current) => ({ ...current, [question.key]: value.slice(0, 200) }))}
            placeholder={question.placeholder}
          />
        ),
      )}

      {garage.length > 1 ? (
        <View style={styles.question}>
          <Text style={styles.questionLabel}>Tus vehículos</Text>
          <Choice
            options={garage.map((item) => ({ id: item, label: item }))}
            selected={garage.includes(vehicle) ? [vehicle] : []}
            onToggle={setVehicle}
          />
        </View>
      ) : null}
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

      <Card>
        <Text style={styles.questionLabel}>Foto del problema (opcional)</Text>
        <Text style={styles.hint}>Una foto ayuda a que te den un precio más exacto.</Text>
        {photo ? <Image source={{ uri: photo.uri }} style={styles.photo} resizeMode="cover" /> : null}
        <Button
          label={photo ? 'Tomar otra foto' : 'Tomar foto'}
          variant="secondary"
          onPress={() => void takePhoto('camera')}
        />
        <Button label="Elegir de la galería" variant="secondary" onPress={() => void takePhoto('library')} />
      </Card>

      <Card highlight>
        <Text style={styles.hint}>{driverDeclaration(service.id)}</Text>
        <Choice
          options={[{ id: 'yes', label: 'Acepto esta declaración' }]}
          selected={declared ? ['yes'] : []}
          onToggle={() => {
            setDeclared((value) => !value);
            setError(null);
          }}
        />
      </Card>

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
  hint: { fontSize: 13, lineHeight: 19, color: Colors.textSecondary },
  question: { gap: 8 },
  questionLabel: { fontSize: 15, fontWeight: '700', color: Colors.text },
  photo: { width: '100%', height: 200, borderRadius: 14, backgroundColor: Colors.surface },
});

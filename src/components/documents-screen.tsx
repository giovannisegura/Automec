import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Linking, Platform, StyleSheet, Text, View } from 'react-native';

import { BackLink, Button, Card, ErrorText, LoadingScreen, Screen, Subtitle, Title } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import {
  DOCS,
  DRIVER_DOCS,
  docLabel,
  documentUrl,
  uploadDocument,
  type DocOwner,
  type DocType,
} from '@/lib/documents';
import { checkDocument } from '@/lib/doc-check';
import { unwrap, usePolling } from '@/lib/polling';
import { supabase } from '@/lib/supabase';

type Row = { doc_type: string; path: string; status?: string };
type Asset = { uri: string; mimeType?: string | null; width?: number; height?: number };
/** Foto que el teléfono no pudo comprobar, a la espera de que la persona decida. */
type Doubt = { type: DocType; asset: Asset; message: string };

/** Pantalla "Mis documentos", igual para quien pide ayuda y para quien la ofrece. */
export function DocumentsScreen({ owner }: { owner: DocOwner }) {
  const docs = owner === 'driver' ? DRIVER_DOCS : DOCS;
  const { session, reloadProfile } = useAuth();
  const userId = session?.user.id ?? '';
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [doubt, setDoubt] = useState<Doubt | null>(null);

  const { data, failed, refresh } = usePolling(async () => {
    const documents = unwrap(
      await supabase
        .from(owner === 'driver' ? 'driver_documents' : 'provider_documents')
        .select('*')
        .eq(owner === 'driver' ? 'driver_id' : 'provider_id', userId),
    ) as Row[];
    // Mi número de DNI, para comprobar que la foto del DNI sea de ese mismo documento.
    const identity = await supabase.from('identities').select('doc_number').eq('user_id', userId).maybeSingle();
    return { documents, dni: (identity.data?.doc_number as string | undefined) ?? null };
  }, 30000);

  if (!data) {
    if (!failed) return <LoadingScreen />;
    return (
      <Screen>
        <BackLink />
        <ErrorText>No pudimos cargar tus documentos. Revisa tu conexión.</ErrorText>
        <Button label="Reintentar" onPress={refresh} />
      </Screen>
    );
  }

  async function pick(type: DocType, source: 'camera' | 'library') {
    setError('');
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.8 };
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
    const asset = result.canceled ? null : result.assets[0];
    if (!asset) return;

    setBusy(type);
    setDoubt(null);
    // Antes de subirla, el teléfono lee la foto y comprueba que sea ese documento.
    const check = await checkDocument(type, asset.uri, data?.dni);
    if (check !== 'ok') {
      const name = docLabel(type);
      setDoubt({
        type,
        asset,
        message:
          check === 'wrong_number'
            ? `En esa foto no logramos leer el número de DNI que registraste (termina en ${data?.dni?.slice(-3) ?? '···'}). Debe ser TU DNI, con el número bien visible.`
            : check === 'unreadable'
            ? `No pudimos leer la foto de "${name}". Tómala de nuevo con buena luz, sin reflejos y con el documento completo.`
            : `Esa foto no parece ser "${name}". Revisa que sea el documento correcto y que se lea bien.`,
      });
      setBusy('');
      return;
    }
    await send(type, asset, false);
  }

  async function send(type: DocType, asset: Asset, needsReview: boolean) {
    setBusy(type);
    setDoubt(null);
    try {
      await uploadDocument(userId, type, asset, owner, needsReview);
    } catch (reason) {
      setError(
        reason instanceof Error && reason.message === 'FORMATO'
          ? 'Ese archivo no es una foto. Usa una imagen JPG o PNG.'
          : 'No se pudo subir la foto. Revisa tu conexión e inténtalo de nuevo.',
      );
    }
    setBusy('');
    refresh();
    // Con el DNI subido se habilita pedir u ofertar.
    if (type === 'dni_front') void reloadProfile();
  }

  async function view(path: string) {
    try {
      await Linking.openURL(await documentUrl(path));
    } catch {
      setError('No se pudo abrir la foto. Inténtalo de nuevo.');
    }
  }

  const uploaded = new Map(data.documents.map((row) => [row.doc_type, row.path]));
  const inReview = new Set(
    data.documents.filter((row) => row.status === 'review').map((row) => row.doc_type),
  );
  const count = docs.filter((spec) => uploaded.has(spec.type) && !inReview.has(spec.type)).length;

  return (
    <Screen>
      <BackLink />
      <Title>Mis documentos</Title>
      <Subtitle>
        {owner === 'driver'
          ? 'Solo la foto de tu DNI (frente) es obligatoria: comprueba que eres tú y que el número coincide con el que registraste. Cada documento que subas aparece como un check ✓ ante quien va a auxiliarte: solo ve el check, nunca la foto. Con más checks, más proveedores querrán atenderte.'
          : 'La foto de tu DNI (frente) es obligatoria para ofertar: comprueba que eres tú. Además, cada documento que subas aparece como un check ✓ junto a tus ofertas. El chofer solo ve el check, nunca la foto: con más checks, más confianza y más trabajos.'}
      </Subtitle>

      <Card highlight={count < docs.length}>
        <Text style={styles.summary}>
          {count === docs.length
            ? '✓ Tienes todos los checks.'
            : `Tienes ${count} de ${docs.length} documentos.`}
        </Text>
      </Card>

      {error ? <ErrorText>{error}</ErrorText> : null}

      {docs.map((spec) => {
        const path = uploaded.get(spec.type);
        return (
          <Card key={spec.type}>
            <View style={styles.header}>
              <Text style={styles.name}>{spec.label}</Text>
              <Text
                style={[
                  styles.badge,
                  inReview.has(spec.type) ? styles.review : path ? styles.done : null,
                ]}>
                {inReview.has(spec.type) ? 'En revisión' : path ? '✓ Subido' : 'Sin subir'}
              </Text>
            </View>
            <Text style={styles.hint}>
              {inReview.has(spec.type)
                ? 'Lo revisaremos a mano. Cuando lo aprobemos tendrás el check.'
                : spec.hint}
            </Text>
            {doubt?.type === spec.type ? (
              <View style={styles.doubt}>
                <Text style={styles.doubtText}>{doubt.message}</Text>
                <Text style={styles.hint}>
                  ¿Es el documento correcto y tu teléfono no logra leerlo? Envíalo para que lo
                  revisemos a mano: el check aparecerá cuando lo aprobemos.
                </Text>
                <Button
                  label="Enviar a revisión manual"
                  variant="secondary"
                  disabled={busy !== ''}
                  onPress={() => void send(doubt.type, doubt.asset, true)}
                />
              </View>
            ) : null}
            {Platform.OS !== 'web' ? (
              <Button
                label={path ? 'Tomar otra foto' : 'Tomar foto'}
                loading={busy === spec.type}
                disabled={busy !== ''}
                onPress={() => void pick(spec.type, 'camera')}
              />
            ) : null}
            <Button
              label="Elegir de la galería"
              variant="secondary"
              loading={Platform.OS === 'web' && busy === spec.type}
              disabled={busy !== ''}
              onPress={() => void pick(spec.type, 'library')}
            />
            {path ? (
              <Button label="Ver lo que subí" variant="secondary" onPress={() => void view(path)} />
            ) : null}
          </Card>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  summary: { fontSize: 16, fontWeight: '700', color: Colors.text },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
  name: { flex: 1, fontSize: 17, fontWeight: '800', color: Colors.text },
  badge: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: Colors.textSecondary,
  },
  done: { color: Colors.success },
  review: { color: Colors.warning },
  doubt: { gap: Spacing.sm, padding: 12, borderRadius: 14, backgroundColor: Colors.primarySoft },
  doubtText: { fontSize: 15, lineHeight: 21, fontWeight: '700', color: Colors.danger },
  hint: { fontSize: 14, lineHeight: 20, color: Colors.textSecondary },
});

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

type Row = { doc_type: string; path: string };

/** Pantalla "Mis documentos", igual para quien pide ayuda y para quien la ofrece. */
export function DocumentsScreen({ owner }: { owner: DocOwner }) {
  const docs = owner === 'driver' ? DRIVER_DOCS : DOCS;
  const { session } = useAuth();
  const userId = session?.user.id ?? '';
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const { data, failed, refresh } = usePolling(async () => {
    const documents = unwrap(
      await supabase
        .from(owner === 'driver' ? 'driver_documents' : 'provider_documents')
        .select('doc_type, path')
        .eq(owner === 'driver' ? 'driver_id' : 'provider_id', userId),
    ) as Row[];
    return { documents };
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
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.5 };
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
    // Antes de subirla, el teléfono lee la foto y comprueba que sea ese documento.
    const check = await checkDocument(type, asset.uri);
    if (check !== 'ok') {
      const name = docLabel(type);
      setError(
        check === 'unreadable'
          ? `No se puede leer la foto de "${name}". Tómala de nuevo con buena luz, sin reflejos y con el documento completo.`
          : `Esa foto no parece ser "${name}". Revisa que sea el documento correcto y que se lea bien.`,
      );
      setBusy('');
      return;
    }
    try {
      await uploadDocument(userId, type, asset, owner);
    } catch (reason) {
      setError(
        reason instanceof Error && reason.message === 'FORMATO'
          ? 'Ese archivo no es una foto. Usa una imagen JPG o PNG.'
          : 'No se pudo subir la foto. Revisa tu conexión e inténtalo de nuevo.',
      );
    }
    setBusy('');
    refresh();
  }

  async function view(path: string) {
    try {
      await Linking.openURL(await documentUrl(path));
    } catch {
      setError('No se pudo abrir la foto. Inténtalo de nuevo.');
    }
  }

  const uploaded = new Map(data.documents.map((row) => [row.doc_type, row.path]));
  const count = docs.filter((spec) => uploaded.has(spec.type)).length;

  return (
    <Screen>
      <BackLink />
      <Title>Mis documentos</Title>
      <Subtitle>
        {owner === 'driver'
          ? 'Ninguno es obligatorio. Cada documento que subas aparece como un check ✓ ante quien va a auxiliarte: solo ve el check, nunca la foto. Con más checks, más proveedores querrán atenderte.'
          : 'Ninguno es obligatorio, pero cada documento que subas aparece como un check ✓ junto a tus ofertas. El chofer solo ve el check, nunca la foto: con más checks, más confianza y más trabajos.'}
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
              <Text style={[styles.badge, path ? styles.done : null]}>
                {path ? '✓ Subido' : 'Sin subir'}
              </Text>
            </View>
            <Text style={styles.hint}>{spec.hint}</Text>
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
  hint: { fontSize: 14, lineHeight: 20, color: Colors.textSecondary },
});

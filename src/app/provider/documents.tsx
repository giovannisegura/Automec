import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Linking, Platform, StyleSheet, Text, View } from 'react-native';

import { BackLink, Button, Card, ErrorText, LoadingScreen, Screen, Subtitle, Title } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { DOCS, documentUrl, isRequired, uploadDocument, type DocType } from '@/lib/documents';
import { unwrap, usePolling } from '@/lib/polling';
import { supabase } from '@/lib/supabase';

type Row = { doc_type: string; path: string };

export default function ProviderDocuments() {
  const { session } = useAuth();
  const userId = session?.user.id ?? '';
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const { data, failed, refresh } = usePolling(async () => {
    const documents = unwrap(
      await supabase.from('provider_documents').select('doc_type, path').eq('provider_id', userId),
    ) as Row[];
    const services = unwrap(
      await supabase.from('provider_services').select('service_type_id').eq('provider_id', userId),
    ) as { service_type_id: string }[];
    return { documents, serviceIds: services.map((item) => item.service_type_id) };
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
    try {
      await uploadDocument(userId, type, asset);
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
  const missing = DOCS.filter(
    (spec) => isRequired(spec, data.serviceIds) && !uploaded.has(spec.type),
  ).length;

  return (
    <Screen>
      <BackLink />
      <Title>Mis documentos</Title>
      <Subtitle>
        Los revisamos para verificar tu cuenta. Solo los ve el equipo de Automec; no se muestran a
        los choferes.
      </Subtitle>

      <Card highlight={missing > 0}>
        <Text style={styles.summary}>
          {missing === 0
            ? '✓ Ya subiste todos los documentos obligatorios.'
            : `Te ${missing === 1 ? 'falta 1 documento obligatorio' : `faltan ${missing} documentos obligatorios`}.`}
        </Text>
      </Card>

      {error ? <ErrorText>{error}</ErrorText> : null}

      {DOCS.map((spec) => {
        const path = uploaded.get(spec.type);
        const required = isRequired(spec, data.serviceIds);
        return (
          <Card key={spec.type}>
            <View style={styles.header}>
              <Text style={styles.name}>{spec.label}</Text>
              <Text style={[styles.badge, path ? styles.done : required ? styles.pending : null]}>
                {path ? 'Subido' : required ? 'Falta' : 'Opcional'}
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
  pending: { color: Colors.primary },
  hint: { fontSize: 14, lineHeight: 20, color: Colors.textSecondary },
});

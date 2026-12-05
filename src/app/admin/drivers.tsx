import { useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { BackLink, Button, Card, Detail, ErrorText, LoadingScreen, Screen, Subtitle, Title } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { docLabel, documentUrl } from '@/lib/documents';
import { unwrap, usePolling } from '@/lib/polling';
import { supabase } from '@/lib/supabase';

type Driver = { id: string; full_name: string; phone: string; doc_types: string[] };
type Document = { driver_id: string; doc_type: string; path: string; status?: string };

/** Documentos que subieron los choferes, para descartar los que no correspondan. */
export default function AdminDrivers() {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  /** Números de DNI ya consultados, para compararlos con la foto del documento. */
  const [ids, setIds] = useState<Record<string, string>>({});
  const { data, failed, refresh } = usePolling(async () => {
    const drivers = unwrap(await supabase.rpc('admin_list_drivers')) as Driver[];
    const documents = unwrap(
      await supabase.from('driver_documents').select('*'),
    ) as Document[];
    return { drivers, documents };
  }, 20000);

  if (!data) {
    if (!failed) return <LoadingScreen />;
    return (
      <Screen>
        <BackLink />
        <ErrorText>No pudimos cargar los choferes. Revisa tu conexión.</ErrorText>
        <Button label="Reintentar" onPress={refresh} />
      </Screen>
    );
  }

  const open = (path: string) =>
    documentUrl(path)
      .then((url) => Linking.openURL(url))
      .catch(() => setError('No se pudo abrir el documento. Inténtalo de nuevo.'));

  const showId = (person: string) => {
    supabase.rpc('admin_identity', { person }).then(({ data: doc }) => {
      setIds((current) => ({ ...current, [person]: typeof doc === 'string' ? doc : 'No registrado' }));
    });
  };

  const approve = (driverId: string, docType: string) => {
    setBusy(driverId + docType);
    setError('');
    supabase
      .rpc('admin_approve_document', { owner: driverId, doc: docType })
      .then(({ error: failure }) => {
        setBusy('');
        if (failure) setError('No se pudo aprobar el documento. Inténtalo de nuevo.');
        refresh();
      });
  };

  const remove = (driverId: string, docType: string) => {
    setBusy(driverId + docType);
    setError('');
    supabase
      .rpc('admin_remove_driver_document', { driver: driverId, doc: docType })
      .then(({ error: failure }) => {
        setBusy('');
        if (failure) setError('No se pudo descartar el documento. Inténtalo de nuevo.');
        refresh();
      });
  };

  return (
    <Screen>
      <BackLink />
      <Title>Documentos de choferes</Title>
      <Subtitle>
        Aquí aparecen los choferes que subieron algún documento. Comprueba que la foto del DNI
        sea del número que registró; si no corresponde, descártala: sin DNI no puede pedir servicios.
      </Subtitle>
      {error ? <ErrorText>{error}</ErrorText> : null}
      {data.drivers.length === 0 ? <Subtitle>Ningún chofer ha subido documentos todavía.</Subtitle> : null}

      {data.drivers.map((driver) => (
        <Card key={driver.id}>
          <View style={styles.person}>
            <Avatar userId={driver.id} size={64} />
            <Text style={styles.name}>{driver.full_name}</Text>
          </View>
          <Detail label="Celular" value={driver.phone} />
          {ids[driver.id] ? (
            <Detail label="DNI registrado (compáralo con la foto)" value={ids[driver.id]} />
          ) : (
            <Button label="Ver número de DNI" variant="secondary" onPress={() => showId(driver.id)} />
          )}
          {data.documents
            .filter((document) => document.driver_id === driver.id)
            .map((document) => (
              <View key={document.doc_type} style={styles.document}>
                <Text style={[styles.documentName, document.status === 'review' && styles.review]}>
                  {document.status === 'review' ? '⏳ En revisión: ' : '✓ '}
                  {docLabel(document.doc_type)}
                </Text>
                {document.status === 'review' ? (
                  <Button
                    label="Aprobar documento"
                    loading={busy === driver.id + document.doc_type}
                    disabled={busy !== ''}
                    onPress={() => approve(driver.id, document.doc_type)}
                  />
                ) : null}
                <View style={styles.actions}>
                  <View style={styles.action}>
                    <Button label="Ver" variant="secondary" onPress={() => void open(document.path)} />
                  </View>
                  <View style={styles.action}>
                    <Button
                      label="Descartar"
                      variant="secondary"
                      loading={busy === driver.id + document.doc_type}
                      disabled={busy !== ''}
                      onPress={() => remove(driver.id, document.doc_type)}
                    />
                  </View>
                </View>
              </View>
            ))}
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  person: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  name: { flex: 1, fontSize: 17, fontWeight: '700', color: Colors.text },
  document: { gap: Spacing.xs },
  documentName: { fontSize: 15, fontWeight: '700', color: Colors.success },
  review: { color: Colors.warning },
  actions: { flexDirection: 'row', gap: Spacing.sm },
  action: { flex: 1 },
});

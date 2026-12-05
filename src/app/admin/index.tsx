import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { ratingSummary } from '@/components/rating';
import {
  Brand,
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
import { docLabel, documentUrl } from '@/lib/documents';
import { unwrap, usePolling } from '@/lib/polling';
import { supabase } from '@/lib/supabase';
import type { VerificationStatus } from '@/lib/types';

type AdminProvider = {
  id: string;
  business_name: string;
  verification_status: VerificationStatus;
  created_at: string;
  full_name: string;
  phone: string;
  email: string;
  services: string[];
  rating_avg: number | null;
  rating_count: number;
};

const SECTIONS: { status: VerificationStatus; title: string; empty: string }[] = [
  {
    status: 'pending',
    title: 'Por revisar',
    empty: 'No hay cuentas esperando revisión.',
  },
  {
    status: 'approved',
    title: 'Aprobados',
    empty: 'Aún no hay proveedores aprobados.',
  },
  { status: 'rejected', title: 'Rechazados', empty: '' },
];

export default function AdminHome() {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  /** Números de DNI ya consultados, para compararlos con la foto del documento. */
  const [ids, setIds] = useState<Record<string, string>>({});
  const { data, failed, refresh } = usePolling(async () => {
    const providers = unwrap(await supabase.rpc('admin_list_providers')) as AdminProvider[];
    const documents = unwrap(
      await supabase.from('provider_documents').select('*'),
    ) as { provider_id: string; doc_type: string; path: string; status?: string }[];
    return { providers, documents };
  }, 15000);

  if (!data) {
    if (!failed) return <LoadingScreen />;
    return (
      <Screen>
        <Title>Administración</Title>
        <ErrorText>No pudimos cargar los proveedores. Revisa tu conexión.</ErrorText>
        <Button label="Reintentar" onPress={refresh} />
      </Screen>
    );
  }

  const setStatus = (provider: AdminProvider, status: VerificationStatus) => {
    setBusy(provider.id + status);
    setError('');
    supabase
      .rpc('admin_set_provider_status', {
        provider: provider.id,
        new_status: status,
      })
      .then(({ error: failure }) => {
        setBusy('');
        if (failure) setError('No se pudo guardar el cambio. Inténtalo de nuevo.');
        refresh();
      });
  };

  const removeDocument = (providerId: string, docType: string) => {
    setBusy(providerId + docType);
    setError('');
    supabase
      .rpc('admin_remove_document', { provider: providerId, doc: docType })
      .then(({ error: failure }) => {
        setBusy('');
        if (failure) setError('No se pudo descartar el documento. Inténtalo de nuevo.');
        refresh();
      });
  };

  const approveDocument = (ownerId: string, docType: string) => {
    setBusy(ownerId + docType);
    setError('');
    supabase
      .rpc('admin_approve_document', { owner: ownerId, doc: docType })
      .then(({ error: failure }) => {
        setBusy('');
        if (failure) setError('No se pudo aprobar el documento. Inténtalo de nuevo.');
        refresh();
      });
  };

  const showId = (person: string) => {
    supabase.rpc('admin_identity', { person }).then(({ data: doc }) => {
      setIds((current) => ({ ...current, [person]: typeof doc === 'string' ? doc : 'No registrado' }));
    });
  };

  const openDocument = (path: string) =>
    documentUrl(path)
      .then((url) => Linking.openURL(url))
      .catch(() => setError('No se pudo abrir el documento. Inténtalo de nuevo.'));

  return (
    <Screen>
      <Brand />
      <Title>Administración</Title>
      <Subtitle>
        Revisa a cada proveedor antes de aprobarlo: mira su foto, llámalo y comprueba que el número de DNI que registró sea el de la foto de su DNI. Si un
        documento no corresponde, descártalo: pierde ese check ante los choferes.
      </Subtitle>
      {error ? <ErrorText>{error}</ErrorText> : null}

      {SECTIONS.map((section) => {
        const list = data.providers.filter((provider) => provider.verification_status === section.status);
        if (list.length === 0 && !section.empty) return null;
        return (
          <View key={section.status} style={styles.section}>
            <Text style={styles.heading}>
              {section.title} ({list.length})
            </Text>
            {list.length === 0 ? <Subtitle>{section.empty}</Subtitle> : null}
            {list.map((provider) => (
              <Card key={provider.id} highlight={section.status === 'pending'}>
                <View style={styles.person}>
                  <Avatar userId={provider.id} size={64} />
                  <Text style={styles.name}>{provider.business_name || 'Sin nombre de negocio'}</Text>
                </View>
                <Detail label="Responsable" value={provider.full_name} />
                <Detail label="Celular" value={provider.phone} />
                <Detail label="Correo" value={provider.email} />
                {ids[provider.id] ? (
                  <Detail label="DNI registrado (compáralo con la foto)" value={ids[provider.id]} />
                ) : (
                  <Button label="Ver número de DNI" variant="secondary" onPress={() => showId(provider.id)} />
                )}
                <Detail
                  label="Servicios"
                  value={provider.services.join(', ') || 'Aún no eligió servicios'}
                />
                <Detail
                  label="Registrado"
                  value={new Date(provider.created_at).toLocaleDateString('es-PE')}
                />
                {provider.rating_count > 0 ? (
                  <Detail
                    label="Calificación"
                    value={ratingSummary(provider.rating_avg, provider.rating_count)}
                  />
                ) : null}
                {data.documents
                  .filter((document) => document.provider_id === provider.id)
                  .map((document) => (
                    <View key={document.doc_type} style={styles.document}>
                      <Text
                        style={[styles.documentName, document.status === 'review' && styles.review]}>
                        {document.status === 'review' ? '⏳ En revisión: ' : '✓ '}
                        {docLabel(document.doc_type)}
                      </Text>
                      {document.status === 'review' ? (
                        <Button
                          label="Aprobar documento"
                          loading={busy === provider.id + document.doc_type}
                          disabled={busy !== ''}
                          onPress={() => approveDocument(provider.id, document.doc_type)}
                        />
                      ) : null}
                      <View style={styles.documentActions}>
                        <View style={styles.action}>
                          <Button
                            label="Ver"
                            variant="secondary"
                            onPress={() => void openDocument(document.path)}
                          />
                        </View>
                        <View style={styles.action}>
                          <Button
                            label="Descartar"
                            variant="secondary"
                            loading={busy === provider.id + document.doc_type}
                            disabled={busy !== ''}
                            onPress={() => removeDocument(provider.id, document.doc_type)}
                          />
                        </View>
                      </View>
                    </View>
                  ))}
                {data.documents.every((document) => document.provider_id !== provider.id) ? (
                  <Detail label="Documentos" value="Aún no subió ninguno" />
                ) : null}
                {provider.phone ? (
                  <Button
                    label="Llamar"
                    variant="secondary"
                    onPress={() => void Linking.openURL(`tel:${provider.phone}`)}
                  />
                ) : null}
                {section.status !== 'approved' ? (
                  <Button
                    label="Aprobar"
                    loading={busy === provider.id + 'approved'}
                    disabled={busy !== ''}
                    onPress={() => setStatus(provider, 'approved')}
                  />
                ) : null}
                {section.status !== 'rejected' ? (
                  <Button
                    label={section.status === 'approved' ? 'Quitar aprobación' : 'Rechazar'}
                    variant="secondary"
                    loading={busy === provider.id + 'rejected'}
                    disabled={busy !== ''}
                    onPress={() => setStatus(provider, 'rejected')}
                  />
                ) : null}
              </Card>
            ))}
          </View>
        );
      })}

      <Button label="Pagos y comisión" onPress={() => router.push('/admin/business')} />
      <Button label="Alertas y bloqueos" variant="secondary" onPress={() => router.push('/admin/alerts')} />
      <Button label="Reportes" variant="secondary" onPress={() => router.push('/admin/reports')} />
      <Button
        label="Reclamos y solicitudes"
        variant="secondary"
        onPress={() => router.push('/admin/claims')}
      />
      <Button
        label="Documentos de choferes"
        variant="secondary"
        onPress={() => router.push('/admin/drivers')}
      />
      <Button label="Mi cuenta" variant="secondary" onPress={() => router.push('/account')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.sm },
  heading: { fontSize: 18, fontWeight: '700', color: Colors.text },
  name: { flex: 1, fontSize: 17, fontWeight: '700', color: Colors.text },
  person: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  document: { gap: Spacing.xs },
  documentName: { fontSize: 15, fontWeight: '700', color: Colors.success },
  review: { color: Colors.warning },
  documentActions: { flexDirection: 'row', gap: Spacing.sm },
  action: { flex: 1 },
});

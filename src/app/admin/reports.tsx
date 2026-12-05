import { useState } from 'react';
import { Linking, StyleSheet, Text } from 'react-native';

import { BackLink, Button, Card, Detail, ErrorText, LoadingScreen, Screen, Subtitle, Title } from '@/components/ui';
import { Colors } from '@/constants/theme';
import { unwrap, usePolling } from '@/lib/polling';
import { supabase } from '@/lib/supabase';

type Report = {
  id: string;
  created_at: string;
  resolved: boolean;
  reason: string;
  reporter_name: string;
  reporter_phone: string;
  reported_id: string;
  reported_name: string;
  reported_phone: string;
  reported_role: string;
  reported_count: number;
};

/** Reportes que los usuarios hacen unos de otros. */
export default function AdminReports() {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  /** Reporte cuyo bloqueo se está confirmando. */
  const [banning, setBanning] = useState('');
  /** Documentos ya consultados (por si hay que identificar a alguien ante la autoridad). */
  const [ids, setIds] = useState<Record<string, string>>({});
  const { data, failed, refresh } = usePolling(
    async () => unwrap(await supabase.rpc('admin_list_reports')) as Report[],
    20000,
  );

  if (!data) {
    if (!failed) return <LoadingScreen />;
    return (
      <Screen>
        <BackLink />
        <ErrorText>No pudimos cargar los reportes. Revisa tu conexión.</ErrorText>
        <Button label="Reintentar" onPress={refresh} />
      </Screen>
    );
  }

  const resolve = (id: string) => {
    setBusy(id);
    setError('');
    supabase.rpc('admin_resolve_report', { report: id }).then(({ error: failure }) => {
      setBusy('');
      if (failure) setError('No se pudo guardar. Inténtalo de nuevo.');
      refresh();
    });
  };

  const showId = (person: string) => {
    supabase.rpc('admin_identity', { person }).then(({ data: doc }) => {
      setIds((current) => ({ ...current, [person]: typeof doc === 'string' ? doc : 'No registrado' }));
    });
  };

  const ban = (report: Report) => {
    setBusy('ban' + report.id);
    setError('');
    supabase
      .rpc('admin_ban_user', { person: report.reported_id, reason: `Reporte: ${report.reason}`.slice(0, 300) })
      .then(({ error: failure }) => {
        setBusy('');
        setBanning('');
        if (failure) setError('No se pudo bloquear. Inténtalo de nuevo.');
        refresh();
      });
  };

  const open = data.filter((report) => !report.resolved);
  return (
    <Screen>
      <BackLink />
      <Title>Reportes</Title>
      <Subtitle>
        Llama a ambas personas antes de decidir. Si se comprueba que alguien pidió
        arreglar por fuera de la app, bloquéalo: su DNI y su celular no podrán volver a registrarse.
      </Subtitle>
      {error ? <ErrorText>{error}</ErrorText> : null}
      {open.length === 0 ? <Subtitle>No hay reportes pendientes.</Subtitle> : null}

      {data.map((report) => (
        <Card key={report.id} highlight={!report.resolved}>
          <Text style={styles.reason}>“{report.reason}”</Text>
          <Detail
            label={`Reportado (${report.reported_role === 'provider' ? 'proveedor' : 'chofer'})`}
            value={`${report.reported_name} · ${report.reported_phone}`}
          />
          {ids[report.reported_id] ? (
            <Detail label="Documento del reportado" value={ids[report.reported_id]} />
          ) : (
            <Button label="Ver documento del reportado" variant="secondary" onPress={() => showId(report.reported_id)} />
          )}
          <Detail label="Reportes que acumula" value={String(report.reported_count)} />
          <Detail label="Quién reporta" value={`${report.reporter_name} · ${report.reporter_phone}`} />
          <Detail label="Fecha" value={new Date(report.created_at).toLocaleDateString('es-PE')} />
          {report.resolved ? (
            <Text style={styles.done}>✓ Atendido</Text>
          ) : (
            <>
              <Button
                label="Llamar al reportado"
                variant="secondary"
                onPress={() => void Linking.openURL(`tel:${report.reported_phone}`)}
              />
              <Button
                label="Llamar a quien reporta"
                variant="secondary"
                onPress={() => void Linking.openURL(`tel:${report.reporter_phone}`)}
              />
              <Button
                label="Marcar como atendido"
                loading={busy === report.id}
                disabled={busy !== ''}
                onPress={() => resolve(report.id)}
              />
              {banning === report.id ? (
                <Button
                  label="Confirmar: bloquear cuenta, DNI y celular"
                  loading={busy === 'ban' + report.id}
                  disabled={busy !== ''}
                  onPress={() => ban(report)}
                />
              ) : (
                <Button
                  label="Bloquear al reportado"
                  variant="secondary"
                  disabled={busy !== ''}
                  onPress={() => setBanning(report.id)}
                />
              )}
            </>
          )}
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  reason: { fontSize: 16, lineHeight: 22, fontWeight: '600', color: Colors.text },
  done: { fontSize: 15, fontWeight: '700', color: Colors.success },
});

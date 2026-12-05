import { useState } from 'react';
import { Linking, StyleSheet, Text } from 'react-native';

import { BackLink, Button, Card, Detail, ErrorText, Field, LoadingScreen, Screen, Subtitle, Title } from '@/components/ui';
import { Colors } from '@/constants/theme';
import { unwrap, usePolling } from '@/lib/polling';
import { supabase } from '@/lib/supabase';

type Alert = {
  id: number;
  created_at: string;
  kind: string;
  detail: string;
  user_id: string;
  full_name: string;
  phone: string;
  role: string;
  banned: boolean;
  alert_count: number;
  report_count: number;
};

type Ban = {
  user_id: string | null;
  full_name: string;
  phone: string;
  role: string;
  doc_number: string | null;
  reason: string;
  created_at: string;
};

const KIND: Record<string, string> = {
  pidio_fuera: 'Le pidió al chofer cancelar o pagar por fuera',
  cancelo_cerca: 'Cancelación con el proveedor ya en el lugar',
  solto_cerca: '"No puedo llegar" estando ya en el lugar',
  pareja_repite: 'La misma pareja vuelve a cancelar',
  cancela_mucho: 'Cancela muchas veces después de aceptar',
  suelta_mucho: 'Suelta muchos trabajos aceptados',
  cobro_distinto: 'Cobró un monto distinto al acordado',
  chat: 'Mensaje sospechoso en el chat',
};

/** Señales de tratos por fuera de la app, y las cuentas bloqueadas. */
export default function AdminAlerts() {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  /** Persona que se está por bloquear y el motivo que se escribirá. */
  const [banning, setBanning] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const { data, failed, refresh } = usePolling(async () => {
    const alerts = unwrap(await supabase.rpc('admin_list_alerts')) as Alert[];
    const bans = unwrap(await supabase.rpc('admin_list_bans')) as Ban[];
    return { alerts, bans };
  }, 20000);

  if (!data) {
    if (!failed) return <LoadingScreen />;
    return (
      <Screen>
        <BackLink />
        <ErrorText>No pudimos cargar las alertas. Revisa tu conexión.</ErrorText>
        <Button label="Reintentar" onPress={refresh} />
      </Screen>
    );
  }

  const run = (key: string, name: string, args: Record<string, unknown>) => {
    setBusy(key);
    setError('');
    supabase.rpc(name, args).then(({ error: failure }) => {
      setBusy('');
      if (failure) setError('No se pudo guardar. Inténtalo de nuevo.');
      else setBanning(null);
      refresh();
    });
  };

  const ban = (person: string) => {
    if (reason.trim().length < 5) {
      setError('Escribe el motivo del bloqueo (queda guardado).');
      return;
    }
    run('ban' + person, 'admin_ban_user', { person, reason: reason.trim() });
  };

  return (
    <Screen>
      <BackLink />
      <Title>Alertas y bloqueos</Title>
      <Subtitle>
        Una alerta es una señal, no una prueba: llama a ambas personas antes de bloquear. El bloqueo
        cierra la cuenta y su DNI y celular no pueden volver a registrarse.
      </Subtitle>
      {error ? <ErrorText>{error}</ErrorText> : null}
      {data.alerts.length === 0 ? <Subtitle>No hay alertas pendientes.</Subtitle> : null}

      {data.alerts.map((alert) => (
        <Card key={alert.id} highlight>
          <Text style={styles.kind}>{KIND[alert.kind] ?? alert.kind}</Text>
          <Text style={styles.detail}>{alert.detail}</Text>
          <Detail
            label={alert.role === 'provider' ? 'Proveedor' : 'Chofer'}
            value={`${alert.full_name} · ${alert.phone}`}
          />
          <Detail
            label="Acumula"
            value={`${alert.alert_count} alertas · ${alert.report_count} reportes`}
          />
          <Detail label="Fecha" value={new Date(alert.created_at).toLocaleString('es-PE')} />
          {alert.phone ? (
            <Button label="Llamar" variant="secondary" onPress={() => void Linking.openURL(`tel:${alert.phone}`)} />
          ) : null}
          {banning === alert.user_id + alert.id ? (
            <>
              <Field
                label="Motivo del bloqueo"
                value={reason}
                onChangeText={(text) => setReason(text.slice(0, 300))}
                placeholder="Ej. Pidió al chofer cancelar y pagar por fuera"
                multiline
              />
              <Button
                label="Confirmar bloqueo de cuenta, DNI y celular"
                loading={busy === 'ban' + alert.user_id}
                disabled={busy !== ''}
                onPress={() => ban(alert.user_id)}
              />
            </>
          ) : (
            <Button
              label="Bloquear a esta persona"
              variant="secondary"
              disabled={busy !== ''}
              onPress={() => {
                setReason(KIND[alert.kind] ?? '');
                setBanning(alert.user_id + alert.id);
              }}
            />
          )}
          <Button
            label="Descartar alerta"
            variant="secondary"
            loading={busy === 'alert' + alert.id}
            disabled={busy !== ''}
            onPress={() => run('alert' + alert.id, 'admin_resolve_alert', { alert: alert.id })}
          />
        </Card>
      ))}

      <Title>Bloqueados ({data.bans.length})</Title>
      {data.bans.map((item) => (
        <Card key={item.user_id ?? item.doc_number}>
          <Text style={styles.kind}>
            {item.user_id ? `${item.full_name} (${item.role === 'provider' ? 'proveedor' : 'chofer'})` : 'Cuenta eliminada'}
          </Text>
          {item.phone ? <Detail label="Celular" value={item.phone} /> : null}
          <Detail label="Documento" value={item.doc_number ?? 'No registrado'} />
          <Detail label="Motivo" value={item.reason} />
          <Detail label="Desde" value={new Date(item.created_at).toLocaleDateString('es-PE')} />
          <Button
            label="Quitar bloqueo"
            variant="secondary"
            loading={busy === 'unban' + (item.user_id ?? item.doc_number)}
            disabled={busy !== ''}
            onPress={() =>
              item.user_id
                ? run('unban' + item.user_id, 'admin_unban_user', { person: item.user_id })
                : run('unban' + item.doc_number, 'admin_unban_doc', { doc: item.doc_number })
            }
          />
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  kind: { fontSize: 16, lineHeight: 22, fontWeight: '800', color: Colors.text },
  detail: { fontSize: 15, lineHeight: 21, color: Colors.text },
});

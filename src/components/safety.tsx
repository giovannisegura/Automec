import { useState } from 'react';
import { Linking, StyleSheet, Text } from 'react-native';

import { Button, Card, ErrorText, Field } from '@/components/ui';
import { Colors } from '@/constants/theme';
import { supabase } from '@/lib/supabase';

type Props = {
  requestId: string;
  /** A quién se reportaría: "proveedor" o "chofer". */
  who: string;
  /** Mientras el servicio está en curso se ofrece llamar a emergencias. */
  active: boolean;
};

/** Seguridad durante un servicio: llamar a emergencias y reportar a la otra persona. */
export function SafetyCard({ requestId, who, active }: Props) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  async function send(fixed?: string) {
    const text = fixed ?? reason.trim();
    if (text.length < 5) {
      setError('Cuéntanos en pocas palabras qué pasó.');
      return;
    }
    setBusy(true);
    setError('');
    const { error: failure } = await supabase.rpc('report_user', {
      request: requestId,
      reason: text,
    });
    setBusy(false);
    if (failure && failure.code !== '23505') {
      setError('No se pudo enviar el reporte. Revisa tu conexión e inténtalo de nuevo.');
      return;
    }
    setSent(true);
  }

  return (
    <Card>
      <Text style={styles.title}>🛡️ Tu seguridad</Text>
      <Text style={styles.text}>
        Confirma que la persona sea la de la foto. Si algo no te da confianza, no continúes.
      </Text>
      {active ? (
        <Button
          label="Emergencia: llamar al 105"
          variant="secondary"
          onPress={() => void Linking.openURL('tel:105')}
        />
      ) : null}
      {sent ? (
        <Text style={styles.sent}>✓ Recibimos tu reporte. Lo revisaremos y te contactaremos si hace falta.</Text>
      ) : open ? (
        <>
          <Field
            label={`¿Qué pasó con el ${who}?`}
            value={reason}
            onChangeText={(text) => setReason(text.slice(0, 500))}
            placeholder="Ej. Quiso cobrar más de lo acordado"
            multiline
          />
          {error ? <ErrorText>{error}</ErrorText> : null}
          <Button label="Enviar reporte" loading={busy} onPress={() => void send()} />
        </>
      ) : (
        <>
          <Text style={styles.text}>
            Todo se acuerda y se termina dentro de Automec. Si el {who} te pide cancelar para
            arreglar por fuera, avísanos: quien lo hace pierde su cuenta y no puede volver a
            registrarse con su DNI.
          </Text>
          {error ? <ErrorText>{error}</ErrorText> : null}
          <Button
            label="Me pidió arreglar por fuera de la app"
            variant="secondary"
            loading={busy}
            onPress={() => void send(`El ${who} me pidió cancelar o arreglar por fuera de la app`)}
          />
          <Button label={`Reportar al ${who} por otro motivo`} variant="secondary" onPress={() => setOpen(true)} />
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 17, fontWeight: '800', color: Colors.text },
  text: { fontSize: 14, lineHeight: 20, color: Colors.textSecondary },
  sent: { fontSize: 15, lineHeight: 21, fontWeight: '700', color: Colors.success },
});

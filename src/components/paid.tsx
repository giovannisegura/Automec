import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { Button, Card, ErrorText, Field } from '@/components/ui';
import { Colors } from '@/constants/theme';
import { formatSoles } from '@/lib/format';
import { supabase } from '@/lib/supabase';

type Props = {
  requestId: string;
  /** Monto acordado en la app. */
  agreed: number;
  /** Lo que el chofer ya confirmó que pagó, o null si aún no responde. */
  paid: number | null;
  onDone: () => void;
};

/** Al terminar, el chofer confirma cuánto pagó: así se detectan cobros distintos a lo acordado. */
export function PaidCard({ requestId, agreed, paid, onDone }: Props) {
  const [other, setOther] = useState(false);
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (paid !== null) return null;

  async function send(value: number) {
    if (!Number.isFinite(value) || value < 0 || value > 99999) {
      setError('Escribe el monto en soles, por ejemplo 80.');
      return;
    }
    setBusy(true);
    setError('');
    const { error: failure } = await supabase.rpc('confirm_paid', { request: requestId, paid: value });
    setBusy(false);
    if (failure) setError('No se pudo guardar. Inténtalo de nuevo.');
    onDone();
  }

  return (
    <Card highlight>
      <Text style={styles.title}>¿Cuánto pagaste?</Text>
      <Text style={styles.text}>
        En la app acordaron {formatSoles(agreed)}. Tu respuesta nos ayuda a cuidar que nadie cobre
        distinto a lo acordado.
      </Text>
      {error ? <ErrorText>{error}</ErrorText> : null}
      {other ? (
        <>
          <Field
            label="Monto que pagaste (S/)"
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            placeholder="Ej. 100"
          />
          <Button label="Guardar" loading={busy} onPress={() => void send(Number(amount.replace(',', '.')))} />
        </>
      ) : (
        <>
          <Button label={`Pagué ${formatSoles(agreed)}`} loading={busy} onPress={() => void send(agreed)} />
          <Button label="Pagué otro monto" variant="secondary" disabled={busy} onPress={() => setOther(true)} />
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 17, fontWeight: '800', color: Colors.text },
  text: { fontSize: 14, lineHeight: 20, color: Colors.textSecondary },
});

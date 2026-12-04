import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Card, ErrorText, Field } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { supabase } from '@/lib/supabase';

/** Texto corto con la reputación de un proveedor, para mostrar junto a su nombre. */
export function ratingSummary(average: number | null, count: number) {
  if (!average || count === 0) return 'Nuevo en Automec';
  return `★ ${Number(average).toFixed(1)} (${count})`;
}

type Props = {
  requestId: string;
  /** A quién se califica, para el título. */
  who: string;
  /** Estrellas ya enviadas, o null si aún no califica. */
  given: number | null;
  onDone: () => void;
};

/** Tarjeta para calificar con estrellas al terminar un servicio. */
export function RatingCard({ requestId, who, given, onDone }: Props) {
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (given !== null) {
    return (
      <Card>
        <Text style={styles.title}>Tu calificación</Text>
        <Text style={styles.given} accessibilityLabel={`${given} de 5 estrellas`}>
          {'★'.repeat(given)}
          <Text style={styles.empty}>{'★'.repeat(5 - given)}</Text>
        </Text>
      </Card>
    );
  }

  async function submit() {
    if (stars === 0) {
      setError('Toca una estrella para calificar.');
      return;
    }
    setBusy(true);
    setError(null);
    const { error: rpcError } = await supabase.rpc('rate_request', {
      request: requestId,
      stars,
      comment: comment.trim(),
    });
    setBusy(false);
    if (rpcError) setError('No se pudo enviar la calificación. Inténtalo de nuevo.');
    onDone();
  }

  return (
    <Card>
      <Text style={styles.title}>¿Cómo fue tu experiencia con {who}?</Text>
      <View style={styles.row} accessibilityRole="radiogroup">
        {[1, 2, 3, 4, 5].map((value) => (
          <Pressable
            key={value}
            accessibilityRole="radio"
            accessibilityLabel={`${value} ${value === 1 ? 'estrella' : 'estrellas'}`}
            aria-checked={stars === value}
            hitSlop={6}
            onPress={() => setStars(value)}>
            <Text style={[styles.star, value <= stars && styles.starOn]}>★</Text>
          </Pressable>
        ))}
      </View>
      <Field
        label="Comentario (opcional)"
        value={comment}
        onChangeText={setComment}
        maxLength={500}
        multiline
      />
      {error ? <ErrorText>{error}</ErrorText> : null}
      <Button label="Enviar calificación" onPress={() => void submit()} loading={busy} />
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 16, fontWeight: '700', color: Colors.text },
  row: { flexDirection: 'row', gap: Spacing.sm },
  star: { fontSize: 40, lineHeight: 46, color: Colors.border },
  starOn: { color: '#E8A200' },
  given: { fontSize: 28, color: '#E8A200' },
  empty: { color: Colors.border },
});

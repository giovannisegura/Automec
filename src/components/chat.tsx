import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button, Card, ErrorText, Field } from '@/components/ui';
import { Colors } from '@/constants/theme';
import { unwrap, usePolling } from '@/lib/polling';
import { supabase } from '@/lib/supabase';

type Message = { id: number; sender_id: string; body: string; created_at: string };
type Props = {
  requestId: string;
  userId: string;
  /** Con quién hablo: "proveedor" o "chofer". */
  who: string;
  /** Solo se puede escribir mientras el servicio está en curso. */
  active: boolean;
};

function hour(iso: string) {
  const date = new Date(iso);
  return `${date.getHours()}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/** Mensajes entre el chofer y el proveedor elegido, sin salir de la app. */
export function Chat({ requestId, userId, who, active }: Props) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const { data, refresh } = usePolling(async () => {
    return unwrap(
      await supabase
        .from('messages')
        .select('id, sender_id, body, created_at')
        .eq('request_id', requestId)
        .order('id', { ascending: false })
        .limit(30),
    ) as Message[];
  }, 4000);

  const messages = [...(data ?? [])].reverse();
  if (!active && messages.length === 0) return null;

  async function send() {
    const body = text.trim();
    if (!body) return;
    setBusy(true);
    setError('');
    const { error: failure } = await supabase.rpc('send_message', { request: requestId, body });
    setBusy(false);
    if (failure) {
      setError('No se pudo enviar el mensaje. Revisa tu conexión.');
      return;
    }
    setText('');
    refresh();
  }

  return (
    <Card>
      <Text style={styles.title}>💬 Mensajes con el {who}</Text>
      {messages.length === 0 ? (
        <Text style={styles.empty}>Escríbele aquí sin compartir más datos. Ej. “Estoy junto al grifo”.</Text>
      ) : (
        <View style={styles.list}>
          {messages.map((message) => {
            const mine = message.sender_id === userId;
            return (
              <View key={message.id} style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
                <Text style={[styles.body, mine && styles.bodyMine]}>{message.body}</Text>
                <Text style={[styles.time, mine && styles.timeMine]}>
                  {mine ? 'Tú' : who === 'chofer' ? 'Chofer' : 'Proveedor'} · {hour(message.created_at)}
                </Text>
              </View>
            );
          })}
        </View>
      )}
      {active ? (
        <>
          <Field
            label="Tu mensaje"
            value={text}
            onChangeText={(value) => setText(value.slice(0, 500))}
            placeholder="Escribe aquí"
            multiline
          />
          {error ? <ErrorText>{error}</ErrorText> : null}
          <Button label="Enviar mensaje" variant="secondary" loading={busy} onPress={() => void send()} />
        </>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 17, fontWeight: '800', color: Colors.text },
  empty: { fontSize: 14, lineHeight: 20, color: Colors.textSecondary },
  list: { gap: 8 },
  bubble: { maxWidth: '85%', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 16, gap: 2 },
  mine: { alignSelf: 'flex-end', backgroundColor: Colors.primary },
  theirs: { alignSelf: 'flex-start', backgroundColor: Colors.surface },
  body: { fontSize: 15, lineHeight: 21, color: Colors.text },
  bodyMine: { color: '#fff' },
  time: { fontSize: 11, color: Colors.textSecondary },
  timeMine: { color: '#ffffffcc' },
});

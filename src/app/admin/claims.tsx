import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { BackLink, Button, Card, Detail, ErrorText, Field, LoadingScreen, Screen, Subtitle, Title } from '@/components/ui';
import { Colors } from '@/constants/theme';
import { CLAIM_LABEL, claimDate, type Claim } from '@/lib/claims';
import { unwrap, usePolling } from '@/lib/polling';
import { supabase } from '@/lib/supabase';

/** Reclamos, quejas, solicitudes sobre datos personales y pedidos de ayuda. */
export default function AdminClaims() {
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(0);
  const [error, setError] = useState('');
  const { data, failed, refresh } = usePolling(
    async () =>
      unwrap(await supabase.from('claims').select('*').order('id', { ascending: false }).limit(100)) as Claim[],
    20000,
  );

  if (!data) {
    if (!failed) return <LoadingScreen />;
    return (
      <Screen>
        <BackLink />
        <ErrorText>No pudimos cargar la lista. Revisa tu conexión.</ErrorText>
        <Button label="Reintentar" onPress={refresh} />
      </Screen>
    );
  }

  async function answer(claim: Claim) {
    const text = (answers[claim.id] ?? '').trim();
    if (text.length < 5) {
      setError('Escribe la respuesta.');
      return;
    }
    setBusy(claim.id);
    setError('');
    const { error: failure } = await supabase.rpc('admin_answer_claim', { claim: claim.id, answer: text });
    setBusy(0);
    if (failure) setError('No se pudo guardar. Inténtalo de nuevo.');
    refresh();
  }

  const pending = data.filter((claim) => !claim.response).length;
  return (
    <Screen>
      <BackLink />
      <Title>Reclamos y solicitudes</Title>
      <Subtitle>
        {pending === 0 ? 'No hay nada pendiente.' : `${pending} sin responder.`} Los reclamos y quejas
        (LR) deben responderse en 15 días hábiles; las solicitudes de datos personales (DP), dentro
        del plazo de ley. Responde también al correo de la persona.
      </Subtitle>
      {error ? <ErrorText>{error}</ErrorText> : null}

      {data.map((claim) => (
        <Card key={claim.id} highlight={!claim.response}>
          <Text style={styles.code}>
            {claim.code} · {CLAIM_LABEL[claim.kind]}
          </Text>
          <Detail label="Fecha" value={claimDate(claim.created_at)} />
          <Detail label="Persona" value={`${claim.full_name}${claim.doc_number ? ` · Doc. ${claim.doc_number}` : ''}`} />
          <Detail label="Contacto" value={[claim.phone, claim.email].filter(Boolean).join(' · ')} />
          <Detail label="Domicilio" value={claim.address} />
          <Detail label="Servicio" value={claim.subject + (claim.amount ? ` · S/ ${claim.amount}` : '')} />
          <Detail label="Detalle" value={claim.detail} />
          <Detail label="Pide" value={claim.request} />
          {claim.response ? (
            <Detail label={`Respondido el ${claim.responded_at ? claimDate(claim.responded_at) : ''}`} value={claim.response} />
          ) : (
            <>
              <Field
                label="Respuesta"
                value={answers[claim.id] ?? ''}
                onChangeText={(text) => setAnswers((current) => ({ ...current, [claim.id]: text.slice(0, 2000) }))}
                multiline
              />
              <Button label="Enviar respuesta" loading={busy === claim.id} onPress={() => void answer(claim)} />
            </>
          )}
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  code: { fontSize: 16, fontWeight: '800', color: Colors.text },
});

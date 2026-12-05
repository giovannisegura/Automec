import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { Linking, StyleSheet, Text } from 'react-native';

import { BackLink, Button, Card, LoadingScreen, Screen, Subtitle, Title } from '@/components/ui';
import { OPERATOR } from '@/constants/legal';
import { Colors } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { CLAIM_LABEL, claimDate, type Claim } from '@/lib/claims';
import { unwrap, usePolling } from '@/lib/polling';
import { supabase } from '@/lib/supabase';

/** Ayuda, Libro de Reclamaciones y solicitudes sobre datos personales. */
export default function Help() {
  const { session } = useAuth();
  const userId = session?.user.id ?? '';
  const { data, refresh } = usePolling(
    async () =>
      unwrap(
        await supabase.from('claims').select('*').eq('user_id', userId).order('id', { ascending: false }).limit(20),
      ) as Claim[],
    30000,
  );

  // Al volver de presentar algo, la lista se actualiza al momento.
  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  if (!session) return <LoadingScreen />;
  const open = (kind: string) => router.push({ pathname: '/claim', params: { kind } });

  return (
    <Screen>
      <BackLink />
      <Title>Ayuda</Title>

      <Card>
        <Text style={styles.heading}>¿Necesitas ayuda?</Text>
        <Text style={styles.text}>Cuéntanos qué pasó y te responderemos aquí mismo y por correo.</Text>
        <Button label="Pedir ayuda" onPress={() => open('ayuda')} />
        <Button
          label={`Escribir a ${OPERATOR.email}`}
          variant="secondary"
          onPress={() => void Linking.openURL(`mailto:${OPERATOR.email}?subject=Ayuda%20Automec`)}
        />
        <Text style={styles.text}>Si estás en peligro, llama al 105 (Policía).</Text>
      </Card>

      <Card>
        <Text style={styles.heading}>📖 Libro de Reclamaciones</Text>
        <Text style={styles.text}>
          Conforme al Código de Protección y Defensa del Consumidor. Reclamo: no estás conforme con
          el servicio. Queja: no estás conforme con la atención.
        </Text>
        <Text style={styles.text}>
          Importante: Automec solo te conecta con proveedores independientes y no cobra el servicio.
          Si el trabajo o el cobro no fue correcto, la devolución se le pide al proveedor. Nosotros
          registramos tu reclamo, se lo trasladamos y podemos cerrar su cuenta, pero no devolvemos
          dinero.
        </Text>
        <Text style={styles.small}>
          {OPERATOR.legalName} · RUC {OPERATOR.ruc} · {OPERATOR.address}
        </Text>
        <Button label="Presentar un reclamo o queja" variant="secondary" onPress={() => open('reclamo')} />
      </Card>

      <Card>
        <Text style={styles.heading}>🔒 Mis datos personales</Text>
        <Text style={styles.text}>
          Puedes pedir una copia de tus datos, corregirlos, que los eliminemos o que dejemos de
          usarlos (derechos de acceso, rectificación, cancelación y oposición).
        </Text>
        <Button label="Hacer una solicitud sobre mis datos" variant="secondary" onPress={() => open('arco')} />
        <Button label="Eliminar mi cuenta" variant="secondary" onPress={() => router.push('/account')} />
      </Card>

      {data && data.length > 0 ? (
        <>
          <Subtitle>Lo que has presentado</Subtitle>
          {data.map((claim) => (
            <Card key={claim.id} highlight={Boolean(claim.response)}>
              <Text style={styles.heading}>
                {claim.code} · {CLAIM_LABEL[claim.kind]}
              </Text>
              <Text style={styles.small}>{claimDate(claim.created_at)}</Text>
              <Text style={styles.text}>{claim.detail}</Text>
              {claim.response ? (
                <Text style={styles.answer}>Respuesta: {claim.response}</Text>
              ) : (
                <Text style={styles.small}>Aún sin respuesta.</Text>
              )}
            </Card>
          ))}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: 17, fontWeight: '800', color: Colors.text },
  text: { fontSize: 14, lineHeight: 20, color: Colors.text },
  small: { fontSize: 12, lineHeight: 17, color: Colors.textSecondary },
  answer: { fontSize: 14, lineHeight: 20, fontWeight: '700', color: Colors.success },
});

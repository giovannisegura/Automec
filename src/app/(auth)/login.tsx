import { Link } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Brand, Button, Card, ErrorText, Field, Screen, Subtitle, Title } from '@/components/ui';
import { OPERATOR } from '@/constants/legal';
import { Colors, Spacing } from '@/constants/theme';
import { authErrorMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

/** Qué es Automec, en pocas palabras, para quien llega por primera vez. */
const REASONS = [
  {
    icon: '🚗',
    title: '¿Te quedaste botado?',
    text: 'Pide grúa, mecánico, cerrajero, batería, llanta o combustible desde donde estés.',
  },
  {
    icon: '💬',
    title: 'Tú eliges',
    text: 'Recibes ofertas con precio y tiempo de llegada, y aceptas la que más te convenga.',
  },
  {
    icon: '🛡️',
    title: 'Con seguridad',
    text: 'Ves la foto, la calificación y los documentos de quien te atiende, y sigues su llegada en el mapa.',
  },
  {
    icon: '🔧',
    title: '¿Ofreces auxilio vial?',
    text: 'Regístrate gratis como proveedor y recibe clientes cerca de ti.',
  },
];

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!email.trim() || !password) {
      setError('Escribe tu correo y tu contraseña.');
      return;
    }
    setBusy(true);
    setError(null);
    const { error: authError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setBusy(false);
    // Si todo sale bien, la app cambia sola de pantalla al detectar la sesión.
    if (authError) setError(authErrorMessage(authError));
  }

  return (
    <Screen>
      <Brand large />
      <Title>Auxilio vial cuando lo necesitas</Title>
      <Subtitle>Grúa, mecánico, cerrajero y más, cerca de ti.</Subtitle>

      <Field
        label="Correo"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        placeholder="tucorreo@ejemplo.com"
      />
      <Field
        label="Contraseña"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="current-password"
        onSubmitEditing={() => void submit()}
      />

      {error ? <ErrorText>{error}</ErrorText> : null}

      <Button label="Ingresar" onPress={() => void submit()} loading={busy} />

      <Link href="/forgot" style={styles.linkMuted}>
        Olvidé mi contraseña
      </Link>

      <Link href="/register" style={styles.link}>
        ¿No tienes cuenta? Regístrate
      </Link>

      <Card>
        <Text style={styles.heading}>¿Qué es Automec?</Text>
        {REASONS.map((reason) => (
          <View key={reason.title} style={styles.reason}>
            <View style={styles.iconBadge}>
              <Text style={styles.icon}>{reason.icon}</Text>
            </View>
            <View style={styles.reasonText}>
              <Text style={styles.reasonTitle}>{reason.title}</Text>
              <Text style={styles.reasonDetail}>{reason.text}</Text>
            </View>
          </View>
        ))}
      </Card>

      <Text style={styles.mission}>
        Automec es desarrollada en el Perú por {OPERATOR.brand}. Nuestro objetivo es simple: que
        nadie se quede solo en la pista.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: 19, fontWeight: '800', color: Colors.text },
  reason: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  iconBadge: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primarySoft,
  },
  icon: { fontSize: 24 },
  reasonText: { flex: 1, gap: 2 },
  reasonTitle: { fontSize: 16, fontWeight: '800', color: Colors.text },
  reasonDetail: { fontSize: 14, lineHeight: 20, color: Colors.textSecondary },
  mission: { fontSize: 14, lineHeight: 20, color: Colors.textSecondary, textAlign: 'center' },
  linkMuted: { fontSize: 15, fontWeight: '600', color: Colors.textSecondary, textAlign: 'center', padding: 4 },
  link: { fontSize: 16, fontWeight: '600', color: Colors.primary, textAlign: 'center', padding: 8 },
});

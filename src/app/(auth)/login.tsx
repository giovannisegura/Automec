import { Link } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { Brand, Button, ErrorText, Field, Screen, Subtitle, Title } from '@/components/ui';
import { OPERATOR } from '@/constants/legal';
import { Colors } from '@/constants/theme';
import { authErrorMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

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

      <Text style={styles.credit}>Una aplicación de {OPERATOR.brand}</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  credit: { fontSize: 13, color: Colors.textSecondary, textAlign: 'center' },
  linkMuted: { fontSize: 15, fontWeight: '600', color: Colors.textSecondary, textAlign: 'center', padding: 4 },
  link: { fontSize: 16, fontWeight: '600', color: Colors.primary, textAlign: 'center', padding: 8 },
});

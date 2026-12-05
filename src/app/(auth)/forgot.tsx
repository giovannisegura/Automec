import { useState } from 'react';

import { BackLink, Button, ErrorText, Field, Screen, Subtitle, Title } from '@/components/ui';
import { authErrorMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

/** Recuperar la contraseña con un código que llega al correo. */
export default function Forgot() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function sendCode() {
    if (!email.trim()) {
      setError('Escribe el correo con el que te registraste.');
      return;
    }
    setBusy(true);
    setError(null);
    const { error: authError } = await supabase.auth.resetPasswordForEmail(email.trim());
    setBusy(false);
    if (authError) setError(authErrorMessage(authError));
    else setSent(true);
  }

  async function change() {
    if (code.trim().length < 6) {
      setError('Escribe el código que llegó a tu correo.');
      return;
    }
    if (password.length < 8) {
      setError('La contraseña nueva debe tener al menos 8 caracteres.');
      return;
    }
    setBusy(true);
    setError(null);
    const verified = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: code.trim(),
      type: 'recovery',
    });
    if (verified.error) {
      setBusy(false);
      setError('El código no es correcto o ya venció. Pide uno nuevo.');
      return;
    }
    // Con el código validado ya hay sesión: se guarda la contraseña nueva y la app entra sola.
    await supabase.auth.updateUser({ password });
  }

  return (
    <Screen>
      <BackLink />
      <Title>Recupera tu contraseña</Title>
      {!sent ? (
        <>
          <Subtitle>Te enviaremos un código a tu correo para que crees una contraseña nueva.</Subtitle>
          <Field
            label="Correo"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            placeholder="tucorreo@ejemplo.com"
          />
          {error ? <ErrorText>{error}</ErrorText> : null}
          <Button label="Enviar código" onPress={() => void sendCode()} loading={busy} />
        </>
      ) : (
        <>
          <Subtitle>
            Si {email.trim()} tiene una cuenta, le llegó un correo con un código. Revisa también la
            carpeta de correo no deseado.
          </Subtitle>
          <Field
            label="Código del correo"
            value={code}
            onChangeText={setCode}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            placeholder="123456"
          />
          <Field
            label="Contraseña nueva"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="new-password"
          />
          {error ? <ErrorText>{error}</ErrorText> : null}
          <Button label="Cambiar contraseña" onPress={() => void change()} loading={busy} />
          <Button
            label="Enviar otro código"
            variant="secondary"
            onPress={() => {
              setSent(false);
              setCode('');
              setError(null);
            }}
          />
        </>
      )}
    </Screen>
  );
}

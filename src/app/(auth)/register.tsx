import { Link } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ConsentList, missingConsent, NO_CONSENTS } from '@/components/consent';
import { Button, ErrorText, Field, Screen, Subtitle, Title } from '@/components/ui';
import { PRIVACY_VERSION, TERMS_VERSION } from '@/constants/legal';
import { Colors, Spacing } from '@/constants/theme';
import { authErrorMessage } from '@/lib/errors';
import { rememberDni } from '@/lib/auth';
import { invalidDni } from '@/lib/legal';
import { supabase } from '@/lib/supabase';

type Role = 'driver' | 'provider';

const ROLES: { value: Role; title: string; detail: string }[] = [
  { value: 'driver', title: 'Soy chofer', detail: 'Necesito pedir auxilio' },
  { value: 'provider', title: 'Ofrezco servicios', detail: 'Mecánico, grúa, cerrajero…' },
];

export default function Register() {
  const [role, setRole] = useState<Role>('driver');
  const [fullName, setFullName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [dni, setDni] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState(false);
  const [consents, setConsents] = useState(NO_CONSENTS);

  function validate(): string | null {
    if (fullName.trim().length < 3) return 'Escribe tu nombre completo.';
    if (role === 'provider' && businessName.trim().length < 2)
      return 'Escribe el nombre de tu negocio (puede ser tu propio nombre).';
    const badDni = invalidDni(dni);
    if (badDni) return badDni;
    if (!/^9\d{8}$/.test(phone)) return 'El celular debe tener 9 dígitos y empezar con 9.';
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return 'Escribe un correo válido.';
    if (password.length < 8) return 'La contraseña debe tener al menos 8 caracteres.';
    return missingConsent(consents, role === 'provider');
  }

  async function submit() {
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError(null);
    // El documento se guarda aparte del perfil, apenas exista la sesión. Si falla, se pide al entrar.
    rememberDni(dni);
    const { data, error: authError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        // Con estos datos la base crea el perfil automáticamente.
        data: {
          role,
          full_name: fullName.trim(),
          phone: `+51${phone}`,
          business_name: role === 'provider' ? businessName.trim() : undefined,
          // Constancia de lo aceptado: versión de cada documento.
          terms_version: TERMS_VERSION,
          privacy_version: PRIVACY_VERSION,
          provider_declaration: role === 'provider' && consents.providerDeclaration,
          marketing_opt_in: consents.marketing,
        },
      },
    });
    setBusy(false);
    if (authError) setError(authErrorMessage(authError));
    // Sin sesión inmediata, Supabase está esperando que confirme su correo.
    else if (!data.session) setConfirmEmail(true);
  }

  if (confirmEmail) {
    return (
      <Screen>
        <Title>Revisa tu correo</Title>
        <Subtitle>
          Te enviamos un enlace a {email.trim()} para confirmar tu cuenta. Después de abrirlo, inicia
          sesión aquí.
        </Subtitle>
        <Link href="/login" style={styles.link}>
          Ir a iniciar sesión
        </Link>
      </Screen>
    );
  }

  return (
    <Screen>
      <Title>Crea tu cuenta</Title>

      <View style={styles.roles} accessibilityRole="radiogroup">
        {ROLES.map((option) => {
          const selected = role === option.value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              aria-checked={selected}
              onPress={() => setRole(option.value)}
              style={[styles.role, selected && styles.roleSelected]}>
              <Text style={[styles.roleTitle, selected && styles.roleTitleSelected]}>
                {option.title}
              </Text>
              <Text style={styles.roleDetail}>{option.detail}</Text>
            </Pressable>
          );
        })}
      </View>

      <Field
        label="Nombre completo"
        value={fullName}
        onChangeText={setFullName}
        autoComplete="name"
      />
      {role === 'provider' ? (
        <Field
          label="Nombre del negocio"
          value={businessName}
          onChangeText={setBusinessName}
          placeholder="Ej. Grúas Pérez"
        />
      ) : null}
      <Field
        label="DNI o carné de extranjería"
        value={dni}
        onChangeText={(text) => setDni(text.replace(/\D/g, '').slice(0, 9))}
        keyboardType="number-pad"
        placeholder="Solo números"
      />
      <Field
        label="Celular"
        value={phone}
        onChangeText={(text) => setPhone(text.replace(/\D/g, '').slice(0, 9))}
        keyboardType="phone-pad"
        autoComplete="tel"
        placeholder="987654321"
      />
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
        autoComplete="new-password"
        placeholder="Mínimo 8 caracteres"
      />

      <ConsentList
        value={consents}
        onChange={(next) => {
          setConsents(next);
          setError(null);
        }}
        isProvider={role === 'provider'}
        showMarketing
      />

      {error ? <ErrorText>{error}</ErrorText> : null}

      <Button label="Crear cuenta" onPress={() => void submit()} loading={busy} />

      <Link href="/login" style={styles.link}>
        Ya tengo cuenta
      </Link>
    </Screen>
  );
}

const styles = StyleSheet.create({
  roles: { flexDirection: 'row', gap: Spacing.sm },
  role: {
    flex: 1,
    padding: Spacing.md,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: Colors.border,
    gap: Spacing.xs,
  },
  roleSelected: { borderColor: Colors.primary, backgroundColor: Colors.primarySoft },
  roleTitle: { fontSize: 16, fontWeight: '700', color: Colors.text },
  roleTitleSelected: { color: Colors.primary },
  roleDetail: { fontSize: 13, color: Colors.textSecondary },
  link: { fontSize: 16, fontWeight: '600', color: Colors.primary, textAlign: 'center', padding: 8 },
});

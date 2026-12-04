import { Redirect } from 'expo-router';

import { Button, ErrorText, LoadingScreen, Screen, Subtitle, Title } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { needsLegalAcceptance } from '@/lib/legal';
import { isSupabaseConfigured } from '@/lib/supabase';

/** Puerta de entrada: decide a qué pantalla va cada persona. */
export default function Index() {
  const { loading, session, profile, profileError, reloadProfile, signOut } = useAuth();

  if (!isSupabaseConfigured) {
    return (
      <Screen>
        <Title>Falta conectar Supabase</Title>
        <Subtitle>
          Crea el archivo .env con los datos de tu proyecto, como explica el README, y vuelve a
          iniciar la app.
        </Subtitle>
      </Screen>
    );
  }

  if (loading) return <LoadingScreen />;
  if (!session) return <Redirect href="/login" />;

  if (!profile) {
    return (
      <Screen>
        <Title>Algo salió mal</Title>
        <ErrorText>{profileError}</ErrorText>
        <Button label="Reintentar" onPress={() => void reloadProfile()} />
        <Button label="Cerrar sesión" variant="secondary" onPress={() => void signOut()} />
      </Screen>
    );
  }

  if (needsLegalAcceptance(profile)) return <Redirect href="/legal/accept" />;
  if (profile.role === 'provider') return <Redirect href="/provider" />;
  if (profile.role === 'driver') return <Redirect href="/driver" />;

  return (
    <Screen>
      <Title>Cuenta de administrador</Title>
      <Subtitle>El panel de administración estará disponible en la web.</Subtitle>
      <Button label="Cerrar sesión" variant="secondary" onPress={() => void signOut()} />
    </Screen>
  );
}

import { Redirect } from 'expo-router';
import { useState } from 'react';

import { ConsentList, missingConsent, NO_CONSENTS } from '@/components/consent';
import { Button, ErrorText, LoadingScreen, Screen, Subtitle, Title } from '@/components/ui';
import { PRIVACY_VERSION, TERMS_VERSION } from '@/constants/legal';
import { useAuth } from '@/lib/auth';
import { needsLegalAcceptance } from '@/lib/legal';
import { supabase } from '@/lib/supabase';

/** Pide aceptar los documentos vigentes a quien aún no lo hizo. */
export default function AcceptLegal() {
  const { loading, profile, reloadProfile, signOut } = useAuth();
  const [consents, setConsents] = useState(NO_CONSENTS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (loading) return <LoadingScreen />;
  if (!profile || !needsLegalAcceptance(profile)) return <Redirect href="/" />;
  const isProvider = profile.role === 'provider';

  async function submit() {
    const problem = missingConsent(consents, isProvider);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError(null);
    const { error: rpcError } = await supabase.rpc('accept_legal', {
      terms: TERMS_VERSION,
      privacy: PRIVACY_VERSION,
      provider_declaration: isProvider,
    });
    if (rpcError) {
      setBusy(false);
      setError('No se pudo guardar tu aceptación. Revisa tu conexión e inténtalo de nuevo.');
      return;
    }
    await reloadProfile();
    setBusy(false);
  }

  return (
    <Screen>
      <Title>Antes de continuar</Title>
      <Subtitle>Necesitamos que leas y aceptes nuestras condiciones para seguir usando Automec.</Subtitle>
      <ConsentList
        value={consents}
        onChange={(next) => {
          setConsents(next);
          setError(null);
        }}
        isProvider={isProvider}
      />
      {error ? <ErrorText>{error}</ErrorText> : null}
      <Button label="Aceptar y continuar" onPress={() => void submit()} loading={busy} />
      <Button label="Cerrar sesión" variant="secondary" onPress={() => void signOut()} />
    </Screen>
  );
}

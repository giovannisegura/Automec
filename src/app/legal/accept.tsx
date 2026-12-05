import { Redirect } from 'expo-router';
import { useState } from 'react';

import { ConsentList, missingConsent, NO_CONSENTS } from '@/components/consent';
import { Button, ErrorText, Field, LoadingScreen, Screen, Subtitle, Title } from '@/components/ui';
import { PRIVACY_VERSION, TERMS_VERSION } from '@/constants/legal';
import { useAuth } from '@/lib/auth';
import { invalidDni, needsDocuments, needsLegalAcceptance } from '@/lib/legal';
import { supabase } from '@/lib/supabase';

/** Pide aceptar los documentos vigentes a quien aún no lo hizo. */
export default function AcceptLegal() {
  const { loading, profile, reloadProfile, signOut } = useAuth();
  const [consents, setConsents] = useState(NO_CONSENTS);
  const [dni, setDni] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (loading) return <LoadingScreen />;
  if (!profile || !needsLegalAcceptance(profile)) return <Redirect href="/" />;
  const isProvider = profile.role === 'provider';
  const askDocuments = needsDocuments(profile);
  const askDni = profile.role !== 'admin' && !profile.has_id;

  async function submit() {
    const problem = (askDni ? invalidDni(dni) : null) ?? (askDocuments ? missingConsent(consents, isProvider) : null);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError(null);
    if (askDni) {
      const { error: idError } = await supabase.rpc('set_identity', { doc: dni });
      if (idError) {
        setBusy(false);
        setError(
          idError.message.includes('DOCUMENTO_EN_USO')
            ? 'Ese documento ya está registrado en otra cuenta. Si es un error, escríbenos.'
            : idError.message.includes('DOCUMENTO_BLOQUEADO')
              ? 'Ese documento o celular fue bloqueado por incumplir las reglas de Automec y no puede registrarse. Si crees que es un error, escríbenos.'
            : 'No se pudo guardar tu documento. Revisa tu conexión e inténtalo de nuevo.',
        );
        return;
      }
    }
    const { error: rpcError } = askDocuments
      ? await supabase.rpc('accept_legal', {
          terms: TERMS_VERSION,
          privacy: PRIVACY_VERSION,
          provider_declaration: isProvider,
        })
      : { error: null };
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
      <Subtitle>
        {askDocuments
          ? 'Necesitamos que leas y aceptes nuestras condiciones para seguir usando Automec.'
          : 'Para la seguridad de todos, necesitamos tu número de documento.'}
      </Subtitle>
      {askDni ? (
        <Field
          label="DNI o carné de extranjería"
          value={dni}
          onChangeText={(text) => setDni(text.replace(/\D/g, '').slice(0, 9))}
          keyboardType="number-pad"
          placeholder="Solo números"
        />
      ) : null}
      {askDni ? (
        <Subtitle>No se muestra a otros usuarios: solo sirve para identificarte si hay un reclamo o lo pide una autoridad.</Subtitle>
      ) : null}
      {askDocuments ? (
        <ConsentList
          value={consents}
          onChange={(next) => {
            setConsents(next);
            setError(null);
          }}
          isProvider={isProvider}
        />
      ) : null}
      {error ? <ErrorText>{error}</ErrorText> : null}
      <Button label="Aceptar y continuar" onPress={() => void submit()} loading={busy} />
      <Button label="Cerrar sesión" variant="secondary" onPress={() => void signOut()} />
    </Screen>
  );
}

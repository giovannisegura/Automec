import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import { forgetPushToken } from './push';
import { isSupabaseConfigured, supabase } from './supabase';
import type { Profile } from './types';

type AuthState = {
  /** Verdadero mientras se averigua si hay una sesión guardada y se carga el perfil. */
  loading: boolean;
  session: Session | null;
  profile: Profile | null;
  /** Mensaje si hay sesión pero no se pudo cargar el perfil. */
  profileError: string | null;
  reloadProfile: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

type LoadedProfile = { id: string; profile: Profile | null; error: string | null };

/** Documento escrito en el registro, a la espera de que exista la sesión para guardarlo. */
let pendingDni: string | null = null;

export function rememberDni(dni: string) {
  pendingDni = dni;
}

async function fetchProfile(id: string): Promise<LoadedProfile> {
  const first = await readProfile(id);
  if (!first.profile || first.profile.has_id || !pendingDni) return first;
  // Recién registrado: se guarda su documento (aparte del perfil) y se vuelve a leer.
  const dni = pendingDni;
  pendingDni = null;
  const { error } = await supabase.rpc('set_identity', { doc: dni });
  return error ? first : readProfile(id);
}

async function readProfile(id: string): Promise<LoadedProfile> {
  const { data, error } = await supabase
    .from('profiles')
    .select(
      'id, role, full_name, phone, accepted_terms_version, accepted_privacy_version, provider_declaration_at, marketing_opt_in, photo_path, has_id, doc_types, banned_at',
    )
    .eq('id', id)
    .maybeSingle();
  if (error) {
    return { id, profile: null, error: 'No pudimos cargar tu perfil. Revisa tu conexión a internet.' };
  }
  if (!data) {
    return { id, profile: null, error: 'Tu cuenta no tiene un perfil. Escríbenos para ayudarte.' };
  }
  return { id, profile: data as Profile, error: null };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [sessionReady, setSessionReady] = useState(!isSupabaseConfigured);
  const [loaded, setLoaded] = useState<LoadedProfile | null>(null);

  const userId = session?.user.id ?? null;

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    // Avisa la sesión guardada al iniciar y luego cada inicio o cierre de sesión.
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setSessionReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    void fetchProfile(userId).then((result) => {
      if (!cancelled) setLoaded(result);
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const reloadProfile = useCallback(async () => {
    if (userId) setLoaded(await fetchProfile(userId));
  }, [userId]);

  const signOut = useCallback(async () => {
    await forgetPushToken().catch(() => undefined);
    await supabase.auth.signOut();
  }, []);

  // Solo vale el perfil cargado para la persona que tiene la sesión ahora.
  const current = userId && loaded?.id === userId ? loaded : null;

  return (
    <AuthContext.Provider
      value={{
        loading: !sessionReady || (userId !== null && !current),
        session,
        profile: current?.profile ?? null,
        profileError: current?.error ?? null,
        reloadProfile,
        signOut,
      }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth debe usarse dentro de <AuthProvider>');
  return value;
}

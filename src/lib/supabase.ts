import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

// Solo se usa la dirección base (https://xxxx.supabase.co), aunque en .env
// se haya pegado con algo más al final, como /rest/v1/.
const url = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? '')
  .trim()
  .replace(/^(https?:\/\/[^/]+).*$/, '$1');
const key = (process.env.EXPO_PUBLIC_SUPABASE_KEY ?? '').trim();

/** Falso mientras no exista el archivo .env con los datos del proyecto de Supabase. */
export const isSupabaseConfigured = url !== '' && key !== '';

export const supabase = createClient(
  url || 'https://sin-configurar.supabase.co',
  key || 'sin-configurar',
  {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  },
);

// En el teléfono, la sesión solo se renueva mientras la app está abierta.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

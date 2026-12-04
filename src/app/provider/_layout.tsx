import { Redirect, Stack } from 'expo-router';

import { useAuth } from '@/lib/auth';

export default function Layout() {
  const { profile } = useAuth();
  // Solo entra quien tiene este rol; el resto vuelve a la puerta de entrada.
  if (profile?.role !== 'provider') return <Redirect href="/" />;
  return <Stack screenOptions={{ headerShown: false }} />;
}

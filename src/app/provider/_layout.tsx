import { Redirect, Stack } from 'expo-router';

import { useAuth } from '@/lib/auth';
import { needsLegalAcceptance } from '@/lib/legal';

export default function Layout() {
  const { profile } = useAuth();
  // Solo entra quien tiene este rol y aceptó las condiciones vigentes.
  if (profile?.role !== 'provider' || profile.banned_at || needsLegalAcceptance(profile)) return <Redirect href="/" />;
  return <Stack screenOptions={{ headerShown: false }} />;
}

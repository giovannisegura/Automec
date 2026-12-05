import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { PushNotifications } from '@/components/push-notifications';
import { AuthProvider } from '@/lib/auth';

export default function RootLayout() {
  return (
    <AuthProvider>
      <PushNotifications />
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }} />
    </AuthProvider>
  );
}

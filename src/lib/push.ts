import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { supabase } from './supabase';

// Con la app abierta, el aviso también se muestra y suena.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/** El identificador de este teléfono para recibir avisos, una vez registrado. */
let registered: string | null = null;

async function register() {
  if (!Device.isDevice) return;
  if (Platform.OS === 'android') {
    // En Android el canal debe existir antes de pedir el permiso.
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Avisos de Automec',
      importance: AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#E11D2E',
    });
    // Las solicitudes nuevas vibran más largo, para que se noten en un taller o en la pista.
    await Notifications.setNotificationChannelAsync('solicitudes', {
      name: 'Solicitudes nuevas',
      importance: AndroidImportance.MAX,
      vibrationPattern: [0, 700, 300, 700, 300, 700],
      lightColor: '#E11D2E',
    });
  }
  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && permission.canAskAgain) {
    permission = await Notifications.requestPermissionsAsync();
  }
  if (!permission.granted) return;

  const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas
    ?.projectId;
  if (!projectId) return;
  const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  const { error } = await supabase.rpc('save_push_token', { new_token: token });
  if (!error) registered = token;
}

/** Al cerrar sesión, este teléfono deja de recibir los avisos de la cuenta. */
export async function forgetPushToken() {
  if (!registered) return;
  const token = registered;
  registered = null;
  await supabase.rpc('remove_push_token', { old_token: token });
}

/** Abre la pantalla a la que apunta un aviso (solo rutas propias de la app). */
function open(response: Notifications.NotificationResponse | null) {
  const url = (response?.notification.request.content.data as { url?: unknown } | undefined)?.url;
  if (typeof url !== 'string') return;
  if (url === '/' || /^\/(driver|provider)\/request\/[0-9a-f-]{36}$/.test(url)) {
    router.push(url as Href);
  }
}

/**
 * Registra este teléfono para recibir avisos de la cuenta que tiene la sesión,
 * y abre la pantalla correspondiente cuando la persona toca un aviso.
 */
export function usePushNotifications(userId: string | null) {
  useEffect(() => {
    if (!userId) return;
    // Sin internet o sin Firebase configurado no hay avisos, pero la app sigue funcionando.
    register().catch(() => undefined);
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    // Aviso que abrió la app estando cerrada.
    const last = Notifications.getLastNotificationResponse();
    if (last) {
      Notifications.clearLastNotificationResponse();
      open(last);
    }
    const subscription = Notifications.addNotificationResponseReceivedListener(open);
    return () => subscription.remove();
  }, [userId]);
}

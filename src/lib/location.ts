import * as Location from 'expo-location';
import { useEffect, useEffectEvent } from 'react';
import { Platform } from 'react-native';

import type { Coords } from './types';

/** Pide permiso y devuelve la ubicación actual. Lanza un Error con mensaje para mostrar. */
export async function getCurrentCoords(): Promise<Coords> {
  let granted = false;
  try {
    granted = (await Location.requestForegroundPermissionsAsync()).granted;
  } catch {
    granted = false;
  }
  if (!granted) {
    throw new Error('Necesitamos permiso de ubicación. Actívalo en los ajustes e inténtalo de nuevo.');
  }
  try {
    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
    });
    return { lat: position.coords.latitude, lng: position.coords.longitude };
  } catch {
    throw new Error('No pudimos obtener tu ubicación. Revisa que el GPS esté encendido.');
  }
}

/**
 * Mientras `active` sea verdadero, sigue la ubicación del dispositivo y avisa
 * cada vez que cambia. Solo funciona con la app abierta.
 */
export function useLiveCoords(active: boolean, onChange: (coords: Coords) => void) {
  const changed = useEffectEvent(onChange);

  useEffect(() => {
    if (!active) return;

    // En el navegador se usa su función propia: la de expo-location no entrega
    // posiciones cuando hay más de un seguimiento abierto a la vez.
    if (Platform.OS === 'web') {
      if (!('geolocation' in navigator)) return;
      const watchId = navigator.geolocation.watchPosition(
        (position) => changed({ lat: position.coords.latitude, lng: position.coords.longitude }),
        () => {},
        { enableHighAccuracy: true, maximumAge: 5000 },
      );
      return () => navigator.geolocation.clearWatch(watchId);
    }

    let stopped = false;
    let subscription: Location.LocationSubscription | null = null;

    Location.requestForegroundPermissionsAsync()
      .then(({ granted }) =>
        granted
          ? Location.watchPositionAsync(
              { accuracy: Location.Accuracy.High, timeInterval: 8000, distanceInterval: 15 },
              (position) =>
                changed({ lat: position.coords.latitude, lng: position.coords.longitude }),
            )
          : null,
      )
      .then((result) => {
        if (stopped) result?.remove();
        else subscription = result;
      })
      .catch(() => {});

    return () => {
      stopped = true;
      subscription?.remove();
    };
  }, [active]);
}

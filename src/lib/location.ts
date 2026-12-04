import * as Location from 'expo-location';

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

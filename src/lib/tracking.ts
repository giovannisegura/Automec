import { useEffect, useRef, useState } from 'react';

import { useLiveCoords } from './location';
import { supabase } from './supabase';
import type { Coords } from './types';

const MIN_MS_BETWEEN_SAVES = 5000;

/**
 * Sigue la ubicación del proveedor mientras `watch` sea verdadero y, si además
 * `share` es verdadero, la guarda para que el chofer lo vea acercarse en el mapa.
 */
export function useProviderLocation(options: { userId: string; watch: boolean; share: boolean }) {
  const { userId, watch, share } = options;
  const [coords, setCoords] = useState<Coords | null>(null);
  const lastSaved = useRef(0);

  useLiveCoords(watch, setCoords);

  // Guarda al empezar a compartir y cada vez que cambia la posición, como mucho
  // una vez cada pocos segundos y sin perder nunca la última posición.
  useEffect(() => {
    if (!share || !coords || !userId) return;
    const wait = Math.max(0, MIN_MS_BETWEEN_SAVES - (Date.now() - lastSaved.current));
    const timer = setTimeout(() => {
      lastSaved.current = Date.now();
      void supabase
        .from('providers')
        .update({ lat: coords.lat, lng: coords.lng, location_updated_at: new Date().toISOString() })
        .eq('id', userId)
        .then(() => {});
    }, wait);
    return () => clearTimeout(timer);
  }, [share, coords, userId]);

  return coords;
}

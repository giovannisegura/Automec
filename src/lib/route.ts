import { useEffect, useRef, useState } from 'react';

import { distanceKm } from './format';
import type { Coords } from './types';

/**
 * Clave gratuita de openrouteservice.org. Es opcional: sin ella el mapa une los
 * dos puntos con una línea recta punteada en lugar de la ruta por las calles.
 */
const ORS_KEY = (process.env.EXPO_PUBLIC_ORS_KEY ?? '').trim();
const ORS_URL = 'https://api.heigit.org/openrouteservice/v2/directions/driving-car/geojson';
/** Hasta qué distancia (en metros) se busca la calle más cercana a cada punto. */
const SNAP_METERS = 1000;

/** Para no gastar el cupo gratuito: se recalcula solo si pasó este tiempo y se avanzó esta distancia. */
const MIN_INTERVAL_MS = 30000;
const MIN_MOVE_KM = 0.15;

export type RouteLine = {
  /** Puntos de la línea como [longitud, latitud]. */
  line: [number, number][];
  /** Verdadero si sigue las calles; falso si es una línea recta de referencia. */
  exact: boolean;
};

export type Route = RouteLine & {
  /** Minutos de viaje estimados (solo con ruta por calles). */
  minutes: number | null;
  /** Kilómetros por recorrer (solo con ruta por calles). */
  km: number | null;
  /** Por qué no hay ruta por calles; solo se muestra mientras desarrollamos. */
  problem: string;
};

type Fetched = { line: [number, number][]; minutes: number; km: number };

function parseRoute(json: unknown): Fetched | null {
  const feature = (json as { features?: unknown[] } | null)?.features?.[0] as
    | {
        geometry?: { coordinates?: unknown };
        properties?: { summary?: { distance?: unknown; duration?: unknown } };
      }
    | undefined;
  const coordinates = feature?.geometry?.coordinates;
  if (!Array.isArray(coordinates) || coordinates.length < 2) return null;
  const line: [number, number][] = [];
  for (const point of coordinates) {
    if (!Array.isArray(point) || typeof point[0] !== 'number' || typeof point[1] !== 'number') {
      return null;
    }
    line.push([point[0], point[1]]);
  }
  const summary = feature?.properties?.summary;
  const seconds = typeof summary?.duration === 'number' ? summary.duration : 0;
  const meters = typeof summary?.distance === 'number' ? summary.distance : 0;
  return {
    line,
    minutes: Math.max(1, Math.round(seconds / 60)),
    km: meters / 1000,
  };
}

/**
 * Ruta desde `from` (quien se mueve) hasta `to` (el destino).
 * Devuelve null mientras falte alguno de los dos puntos.
 */
export function useRoute(from: Coords | null, to: Coords | null): Route | null {
  const [fetched, setFetched] = useState<Fetched | null>(null);
  const [problem, setProblem] = useState('');
  const last = useRef<{ at: number; from: Coords } | null>(null);
  const fromLat = from?.lat;
  const fromLng = from?.lng;
  const toLat = to?.lat;
  const toLng = to?.lng;

  useEffect(() => {
    if (!ORS_KEY) return;
    if (fromLat == null || fromLng == null || toLat == null || toLng == null) return;
    const origin = { lat: fromLat, lng: fromLng };
    const previous = last.current;
    if (
      previous &&
      (Date.now() - previous.at < MIN_INTERVAL_MS ||
        distanceKm(previous.from, origin) < MIN_MOVE_KM)
    ) {
      return;
    }
    last.current = { at: Date.now(), from: origin };
    fetch(ORS_URL, {
      method: 'POST',
      headers: { Authorization: ORS_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        coordinates: [
          [fromLng, fromLat],
          [toLng, toLat],
        ],
        radiuses: [SNAP_METERS, SNAP_METERS],
      }),
    })
      .then(async (response) => {
        if (!response.ok) {
          setProblem(`el servicio respondió ${response.status}: ${(await response.text()).slice(0, 160)}`);
          return;
        }
        const route = parseRoute(await response.json());
        if (route) {
          setFetched(route);
          setProblem('');
        } else {
          setProblem('respuesta sin ruta');
        }
      })
      .catch((error: unknown) => {
        // Sin ruta: se sigue mostrando la línea recta.
        setProblem(`sin conexión con el servicio (${String(error)})`);
      });
  }, [fromLat, fromLng, toLat, toLng]);

  if (!from || !to) return null;
  if (fetched) return { ...fetched, exact: true, problem: '' };
  return {
    line: [
      [from.lng, from.lat],
      [to.lng, to.lat],
    ],
    exact: false,
    minutes: null,
    km: null,
    problem: ORS_KEY ? problem : 'falta EXPO_PUBLIC_ORS_KEY en el archivo .env',
  };
}

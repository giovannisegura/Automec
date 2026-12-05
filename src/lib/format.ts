import type { Coords, RequestStatus } from './types';

export const ACTIVE_STATUSES: RequestStatus[] = ['open', 'accepted', 'en_route', 'in_progress'];

/** Cómo se le explica cada estado al chofer. */
export const DRIVER_STATUS: Record<RequestStatus, string> = {
  open: 'Esperando ofertas',
  accepted: 'Oferta aceptada',
  en_route: 'Tu auxilio va en camino',
  in_progress: 'Están trabajando en tu vehículo',
  completed: 'Servicio completado',
  cancelled: 'Solicitud cancelada',
};

/** Cómo se le explica cada estado al proveedor. */
export const PROVIDER_STATUS: Record<RequestStatus, string> = {
  open: 'Abierta',
  accepted: 'Te eligieron: ponte en camino',
  en_route: 'Vas en camino',
  in_progress: 'Trabajando',
  completed: 'Servicio completado',
  cancelled: 'Cancelada por el chofer',
};

export function formatSoles(amount: number) {
  return `S/ ${Number(amount).toFixed(2)}`;
}

/** Distancia en línea recta entre dos puntos, en kilómetros. */
export function distanceKm(a: Coords, b: Coords) {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

export function formatDistance(km: number) {
  return km < 1 ? `a ${Math.round(km * 1000)} m` : `a ${km.toFixed(1)} km`;
}

/** Enlace que abre la ruta hasta ese punto en Google Maps. */
export function directionsUrl({ lat, lng }: Coords) {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

export function minutesAgo(iso: string) {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (minutes < 1) return 'hace un momento';
  if (minutes < 60) return `hace ${minutes} min`;
  return `hace ${Math.round(minutes / 60)} h`;
}

/** Enlace que abre un chat de WhatsApp con ese número. */
export function whatsappUrl(phone: string) {
  return `https://wa.me/${phone.replace(/\D/g, '')}`;
}

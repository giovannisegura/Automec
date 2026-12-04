import type { Coords } from './types';

export type MapMarker = Coords & {
  id: string;
  /** Emoji que se dibuja como pin. */
  emoji: string;
  label?: string;
  /** Si es verdadero, la persona puede arrastrar el pin para corregir su posición. */
  draggable?: boolean;
};

export type MapMessage = { type: 'move'; id: string; lat: number; lng: number };

/** Texto seguro para incrustar datos dentro de una etiqueta <script>. */
export function toScript(value: unknown) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(new RegExp(String.fromCharCode(0x2028), 'g'), '\\u2028')
    .replace(new RegExp(String.fromCharCode(0x2029), 'g'), '\\u2029');
}

/**
 * Página del mapa: Leaflet con mapa base de CARTO sobre datos de OpenStreetMap (sin clave).
 * Se muestra dentro de un WebView en el teléfono y de un iframe en la web.
 */
export function buildMapHtml(initial: MapMarker[]) {
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<style>
  html, body, #map { height: 100%; margin: 0; background: #e8eaed; }
  .pin { font-size: 30px; line-height: 36px; text-align: center; }
</style>
</head>
<body>
<div id="map"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
  var map = L.map('map');
  // Mapa base de CARTO (datos de OpenStreetMap). Se usa en lugar del servidor de
  // OpenStreetMap, que rechaza las peticiones hechas desde un WebView o iframe.
  L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
    subdomains: 'abcd',
    maxZoom: 20,
    attribution: '&copy; OpenStreetMap &copy; CARTO'
  }).addTo(map);

  var layers = {};
  var fitted = '';

  function send(message) {
    var text = JSON.stringify(message);
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(text);
    else window.parent.postMessage(text, '*');
  }

  window.update = function (markers) {
    var seen = {};
    markers.forEach(function (m) {
      seen[m.id] = true;
      var layer = layers[m.id];
      if (!layer) {
        layer = layers[m.id] = L.marker([m.lat, m.lng], {
          icon: L.divIcon({ className: 'pin', html: m.emoji, iconSize: [36, 36], iconAnchor: [18, 32] }),
          draggable: !!m.draggable,
          title: m.label || ''
        }).addTo(map);
        if (m.draggable) {
          layer.on('dragend', function () {
            var p = layer.getLatLng();
            send({ type: 'move', id: m.id, lat: p.lat, lng: p.lng });
          });
        }
      } else if (!m.draggable) {
        layer.setLatLng([m.lat, m.lng]);
      }
    });
    Object.keys(layers).forEach(function (id) {
      if (!seen[id]) { map.removeLayer(layers[id]); delete layers[id]; }
    });
    // Solo se reencuadra cuando aparece o desaparece un pin, no en cada movimiento.
    var key = markers.map(function (m) { return m.id; }).join(',');
    if (key !== fitted && markers.length) {
      fitted = key;
      if (markers.length === 1) map.setView([markers[0].lat, markers[0].lng], 16);
      else map.fitBounds(markers.map(function (m) { return [m.lat, m.lng]; }), { padding: [40, 40], maxZoom: 16 });
    }
  };

  window.addEventListener('message', function (event) {
    try {
      var data = JSON.parse(event.data);
      if (data && data.type === 'markers') window.update(data.markers);
    } catch (e) {}
  });

  window.update(${toScript(initial)});
</script>
</body>
</html>`;
}

export function parseMapMessage(text: unknown): MapMessage | null {
  if (typeof text !== 'string') return null;
  try {
    const data = JSON.parse(text) as Partial<MapMessage>;
    if (data.type === 'move' && typeof data.lat === 'number' && typeof data.lng === 'number') {
      return { type: 'move', id: String(data.id), lat: data.lat, lng: data.lng };
    }
  } catch {
    // No es un mensaje del mapa.
  }
  return null;
}

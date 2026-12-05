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

const MAPLIBRE = 'https://unpkg.com/maplibre-gl@5.24.1/dist';
/** Mapa base gratuito y sin clave de OpenFreeMap (datos de OpenStreetMap). */
const MAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty';

/**
 * Página del mapa: MapLibre con el mapa base de OpenFreeMap.
 * Se muestra dentro de un WebView en el teléfono y de un iframe en la web.
 */
export function buildMapHtml(initial: MapMarker[]) {
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<link rel="stylesheet" href="${MAPLIBRE}/maplibre-gl.css">
<style>
  html, body, #map { height: 100%; margin: 0; background: #e8eaed; }
  .pin { font-size: 30px; line-height: 34px; cursor: pointer; user-select: none; }
</style>
</head>
<body>
<div id="map"></div>
<script src="${MAPLIBRE}/maplibre-gl.js"></script>
<script>
  var initial = ${toScript(initial)};
  var first = initial[0] || { lat: -12.0464, lng: -77.0428 };
  var map = new maplibregl.Map({
    container: 'map',
    style: '${MAP_STYLE}',
    center: [first.lng, first.lat],
    zoom: 15,
    attributionControl: { compact: true }
  });
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-left');

  // Nombres de calles y lugares en español (o el nombre local si no hay traducción).
  map.on('load', function () {
    map.getStyle().layers.forEach(function (layer) {
      if (layer.type === 'symbol' && layer.layout && layer.layout['text-field']) {
        map.setLayoutProperty(layer.id, 'text-field', ['coalesce', ['get', 'name:es'], ['get', 'name']]);
      }
    });
  });

  var layers = {};
  var fitted = '';

  // Línea del trayecto: continua si sigue las calles, punteada si es solo referencia.
  var route = null;
  var styleReady = false;
  var routeFitted = false;
  function drawRoute() {
    if (!styleReady) return;
    var data = {
      type: 'Feature',
      properties: {},
      geometry: { type: 'LineString', coordinates: route ? route.line : [] }
    };
    var exact = !!(route && route.exact);
    if (!map.getSource('route')) {
      map.addSource('route', { type: 'geojson', data: data });
      map.addLayer({
        id: 'route-exact', type: 'line', source: 'route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#D9480F', 'line-width': 5, 'line-opacity': 0.85 }
      });
      map.addLayer({
        id: 'route-rough', type: 'line', source: 'route',
        paint: { 'line-color': '#D9480F', 'line-width': 3, 'line-opacity': 0.7, 'line-dasharray': [1, 2] }
      });
    } else {
      map.getSource('route').setData(data);
    }
    map.setLayoutProperty('route-exact', 'visibility', exact ? 'visible' : 'none');
    map.setLayoutProperty('route-rough', 'visibility', exact ? 'none' : 'visible');
  }
  window.setRoute = function (next) {
    route = next && next.line && next.line.length > 1 ? next : null;
    drawRoute();
    // La primera vez que llega la ruta por calles se encuadra completa.
    if (route && route.exact && !routeFitted) {
      routeFitted = true;
      var bounds = new maplibregl.LngLatBounds();
      route.line.forEach(function (point) { bounds.extend(point); });
      map.fitBounds(bounds, { padding: { top: 60, bottom: 60, left: 40, right: 40 }, maxZoom: 16, duration: 0 });
    }
    if (!route) routeFitted = false;
  };
  map.on('load', function () { styleReady = true; drawRoute(); });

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
        var el = document.createElement('div');
        el.className = 'pin';
        el.textContent = m.emoji;
        el.title = m.label || '';
        layer = layers[m.id] = new maplibregl.Marker({ element: el, anchor: 'bottom', draggable: !!m.draggable })
          .setLngLat([m.lng, m.lat])
          .addTo(map);
        if (m.draggable) {
          layer.on('dragend', function () {
            var p = layer.getLngLat();
            send({ type: 'move', id: m.id, lat: p.lat, lng: p.lng });
          });
        }
      } else if (!m.draggable) {
        layer.setLngLat([m.lng, m.lat]);
      }
    });
    Object.keys(layers).forEach(function (id) {
      if (!seen[id]) { layers[id].remove(); delete layers[id]; }
    });
    // Solo se reencuadra cuando aparece o desaparece un pin, no en cada movimiento.
    var key = markers.map(function (m) { return m.id; }).join(',');
    if (key !== fitted && markers.length) {
      fitted = key;
      if (markers.length === 1) {
        map.jumpTo({ center: [markers[0].lng, markers[0].lat], zoom: 15 });
      } else {
        var bounds = new maplibregl.LngLatBounds();
        markers.forEach(function (m) { bounds.extend([m.lng, m.lat]); });
        map.fitBounds(bounds, { padding: { top: 60, bottom: 100, left: 50, right: 50 }, maxZoom: 16, duration: 0 });
      }
    }
  };

  window.addEventListener('message', function (event) {
    try {
      var data = JSON.parse(event.data);
      if (data && data.type === 'markers') window.update(data.markers);
      if (data && data.type === 'route') window.setRoute(data.route);
    } catch (e) {}
  });

  window.update(initial);
</script>
</body>
</html>`;
}

export function parseMapMessage(text: unknown): MapMessage | null {
  if (typeof text !== 'string') return null;
  try {
    const data = JSON.parse(text) as Partial<MapMessage>;
    if (data.type === 'move' && typeof data.lat === 'number' && typeof data.lng === 'number') {
      return {
        type: 'move',
        id: String(data.id),
        lat: data.lat,
        lng: data.lng,
      };
    }
  } catch {
    // No es un mensaje del mapa.
  }
  return null;
}

import type { Coords } from './types';

export type MapMarker = Coords & {
  id: string;
  /** Emoji que se dibuja como pin. */
  emoji: string;
  label?: string;
  /**
   * Si es verdadero, la persona puede corregir la posición: arrastra el pin con un
   * dedo o toca el punto exacto del mapa.
   */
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
  .pin { cursor: pointer; user-select: none; filter: drop-shadow(0 4px 6px rgba(11,11,15,.35)); }
  .pin svg { display: block; }
  .badge {
    width: 44px; height: 44px; border-radius: 50%; background: #fff; border: 3px solid #E11D2E;
    box-sizing: border-box; display: flex; align-items: center; justify-content: center;
    font-size: 22px; line-height: 1; box-shadow: 0 4px 12px rgba(11,11,15,.3); user-select: none;
  }
  /* Pin que se arrastra: zona de toque grande para agarrarlo fácil con el dedo. */
  .grab {
    width: 84px; height: 92px; display: flex; align-items: flex-end; justify-content: center;
    cursor: grab; touch-action: none; user-select: none; -webkit-user-select: none;
    -webkit-tap-highlight-color: transparent;
  }
  .grab svg {
    display: block; transform-origin: 50% 100%; transition: transform .12s ease;
    filter: drop-shadow(0 4px 6px rgba(11,11,15,.35));
  }
  .grab.moving svg { transform: scale(1.25) translateY(-6px); }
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
  // Dos dedos acercan o alejan; sin girar ni inclinar, para que el mapa no se desoriente.
  map.dragRotate.disable();
  map.touchPitch.disable();
  map.touchZoomRotate.enable();
  map.touchZoomRotate.disableRotation();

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
  var PIN_EMOJI = '\uD83D\uDCCD';
  var PIN_SVG = '<svg width="38" height="50" viewBox="0 0 38 50"><path d="M19 49C17 46 2 33 2 19a17 17 0 1 1 34 0c0 14-15 27-17 30z" fill="#E11D2E" stroke="#fff" stroke-width="2.5"/><circle cx="19" cy="19" r="6.5" fill="#fff"/></svg>';

  // Pin movible: se arrastra con un dedo, o se toca el punto exacto del mapa.
  var picking = initial.filter(function (m) { return m.draggable; })[0];
  if (picking) {
    var grabEl = document.createElement('div');
    grabEl.className = 'grab';
    grabEl.innerHTML = PIN_SVG.replace('width="38" height="50"', 'width="46" height="60"');
    var picker = new maplibregl.Marker({ element: grabEl, anchor: 'bottom', draggable: true })
      .setLngLat([picking.lng, picking.lat])
      .addTo(map);
    map.jumpTo({ center: [picking.lng, picking.lat], zoom: 16 });
    var report = function () {
      var c = picker.getLngLat();
      send({ type: 'move', id: picking.id, lat: c.lat, lng: c.lng });
    };
    picker.on('dragstart', function () { grabEl.className = 'grab moving'; });
    picker.on('dragend', function () { grabEl.className = 'grab'; report(); });
    map.on('click', function (event) { picker.setLngLat(event.lngLat); report(); });
  }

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
        paint: { 'line-color': '#E11D2E', 'line-width': 5, 'line-opacity': 0.85 }
      });
      map.addLayer({
        id: 'route-rough', type: 'line', source: 'route',
        paint: { 'line-color': '#E11D2E', 'line-width': 3, 'line-opacity': 0.7, 'line-dasharray': [1, 2] }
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
      map.fitBounds(bounds, { padding: { top: 84, bottom: 60, left: 44, right: 44 }, maxZoom: 16, duration: 0 });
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
      if (m.draggable) return;
      seen[m.id] = true;
      var layer = layers[m.id];
      if (!layer) {
        var el = document.createElement('div');
        var isPin = m.emoji === PIN_EMOJI;
        el.className = isPin ? 'pin' : 'badge';
        if (isPin) el.innerHTML = PIN_SVG; else el.textContent = m.emoji;
        el.title = m.label || '';
        layer = layers[m.id] = new maplibregl.Marker({ element: el, anchor: isPin ? 'bottom' : 'center' })
          .setLngLat([m.lng, m.lat])
          .addTo(map);
      } else {
        layer.setLngLat([m.lng, m.lat]);
      }
    });
    Object.keys(layers).forEach(function (id) {
      if (!seen[id]) { layers[id].remove(); delete layers[id]; }
    });
    // Solo se reencuadra cuando aparece o desaparece un pin, no en cada movimiento.
    markers = markers.filter(function (m) { return !m.draggable; });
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

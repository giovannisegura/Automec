import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
// WebView<object>: sin el parámetro, los tipos de la librería no aceptan ninguna propiedad.

import { buildMapHtml, parseMapMessage, toScript, type MapMarker } from '@/lib/map-html';
import type { RouteLine } from '@/lib/route';
import type { Coords } from '@/lib/types';

type Props = {
  markers: MapMarker[];
  /** Trayecto que se dibuja entre dos pines. */
  route?: RouteLine | null;
  /** Se llama cuando la persona arrastra un pin movible. */
  onMove?: (coords: Coords) => void;
  height?: number;
};

/** Mapa con pines (versión para el teléfono). */
export function MapView({ markers, route = null, onMove, height = 260 }: Props) {
  const ref = useRef<WebView<object>>(null);
  // La página se crea una sola vez; los cambios posteriores se envían como mensajes.
  const [html] = useState(() => buildMapHtml(markers));
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (ready) ref.current?.injectJavaScript(`window.update(${toScript(markers)}); true;`);
  }, [markers, ready]);

  useEffect(() => {
    if (ready) ref.current?.injectJavaScript(`window.setRoute(${toScript(route)}); true;`);
  }, [route, ready]);

  return (
    <View style={[styles.frame, { height }]}>
      <WebView<object>
        ref={ref}
        source={{ html }}
        originWhitelist={['*']}
        // En Android evita que la pantalla se desplace mientras se toca el mapa:
        // así funcionan arrastrar el pin y el zoom con dos dedos.
        nestedScrollEnabled
        overScrollMode="never"
        setBuiltInZoomControls={false}
        onLoadEnd={() => setReady(true)}
        onMessage={(event) => {
          const message = parseMapMessage(event.nativeEvent.data);
          if (message) onMove?.({ lat: message.lat, lng: message.lng });
        }}
        style={styles.fill}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { borderRadius: 12, overflow: 'hidden', backgroundColor: '#e8eaed' },
  fill: { flex: 1, backgroundColor: 'transparent' },
});

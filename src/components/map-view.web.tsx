import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { buildMapHtml, parseMapMessage, type MapMarker } from '@/lib/map-html';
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

/** Mapa con pines (versión para el navegador). */
export function MapView({ markers, route = null, onMove, height = 260 }: Props) {
  const ref = useRef<HTMLIFrameElement>(null);
  // La página se crea una sola vez; los cambios posteriores se envían como mensajes.
  const [html] = useState(() => buildMapHtml(markers));
  const [ready, setReady] = useState(false);
  const moved = useEffectEvent((coords: Coords) => onMove?.(coords));

  useEffect(() => {
    if (ready) {
      ref.current?.contentWindow?.postMessage(JSON.stringify({ type: 'markers', markers }), '*');
    }
  }, [markers, ready]);

  useEffect(() => {
    if (ready) {
      ref.current?.contentWindow?.postMessage(JSON.stringify({ type: 'route', route }), '*');
    }
  }, [route, ready]);

  useEffect(() => {
    const listener = (event: MessageEvent) => {
      if (event.source !== ref.current?.contentWindow) return;
      const message = parseMapMessage(event.data);
      if (message) moved({ lat: message.lat, lng: message.lng });
    };
    window.addEventListener('message', listener);
    return () => window.removeEventListener('message', listener);
  }, []);

  return (
    <View style={[styles.frame, { height }]}>
      <iframe
        ref={ref}
        title="Mapa"
        srcDoc={html}
        sandbox="allow-scripts"
        onLoad={() => setReady(true)}
        style={{ border: 0, width: '100%', height: '100%' }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { borderRadius: 12, overflow: 'hidden', backgroundColor: '#e8eaed' },
});

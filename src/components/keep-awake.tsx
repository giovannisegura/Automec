import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useEffect } from 'react';

const TAG = 'automec-en-camino';

/**
 * Mientras está en pantalla, evita que el teléfono se bloquee solo.
 * Se usa cuando el proveedor va en camino: su ubicación solo se comparte con la app abierta.
 */
export function KeepAwake() {
  useEffect(() => {
    // Si el teléfono o el navegador no lo permiten, la app sigue funcionando igual.
    const ready = activateKeepAwakeAsync(TAG).catch(() => undefined);
    return () => {
      void ready.then(() => deactivateKeepAwake(TAG)).catch(() => undefined);
    };
  }, []);
  return null;
}

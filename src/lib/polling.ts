import { useCallback, useEffect, useEffectEvent, useState } from 'react';

/**
 * Carga datos al abrir la pantalla y los vuelve a pedir cada pocos segundos,
 * para que las ofertas y los cambios de estado aparezcan solos.
 */
export function usePolling<T>(load: () => Promise<T>, everyMs = 5000) {
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);
  const [manual, setManual] = useState(0);
  const run = useEffectEvent(load);

  useEffect(() => {
    let cancelled = false;
    const tick = () => {
      run()
        .then((next) => {
          if (cancelled) return;
          setData(next);
          setFailed(false);
        })
        .catch(() => {
          if (!cancelled) setFailed(true);
        });
    };
    tick();
    const timer = setInterval(tick, everyMs);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [everyMs, manual]);

  const refresh = useCallback(() => setManual((n) => n + 1), []);
  return { data, failed, refresh };
}

/** Convierte una respuesta de Supabase en dato o error. */
export function unwrap<T>(result: { data: T | null; error: unknown }): T {
  if (result.error || result.data === null) throw result.error ?? new Error('sin datos');
  return result.data;
}

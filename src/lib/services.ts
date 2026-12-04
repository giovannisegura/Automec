import { useEffect, useState } from 'react';

import { supabase } from './supabase';
import type { ServiceType } from './types';

/** Carga el catálogo de servicios (grúa, mecánico, cerrajero...). */
export function useServiceTypes() {
  const [services, setServices] = useState<ServiceType[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    supabase
      .from('service_types')
      .select('id, name, description, icon')
      .order('sort_order')
      .then(({ data, error }) => {
        if (cancelled) return;
        setFailed(error !== null);
        if (data) setServices(data as ServiceType[]);
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  return { services, failed, retry: () => setAttempt((n) => n + 1) };
}

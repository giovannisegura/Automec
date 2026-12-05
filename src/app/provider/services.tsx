import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Choice } from '@/components/choice';
import { BackLink, Button, ErrorText, LoadingScreen, Screen, Subtitle, Title } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { useServiceTypes } from '@/lib/services';
import { supabase } from '@/lib/supabase';
import type { Provider } from '@/lib/types';

/** El proveedor marca qué servicios ofrece. */
export default function ProviderServices() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const { services, failed: servicesFailed, retry: retryServices } = useServiceTypes();

  const [provider, setProvider] = useState<Provider | null>(null);
  const [offered, setOffered] = useState<Set<string>>(new Set());
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);

  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    void Promise.all([
      supabase
        .from('providers')
        .select('id, business_name, verification_status, is_available, radius_km')
        .eq('id', userId)
        .maybeSingle(),
      supabase.from('provider_services').select('service_type_id').eq('provider_id', userId),
    ]).then(([providerResult, offeredResult]) => {
      if (cancelled) return;
      if (providerResult.error || offeredResult.error || !providerResult.data) {
        setError('No pudimos cargar tus datos. Revisa tu conexión.');
      } else {
        setError(null);
        setProvider(providerResult.data as Provider);
        setOffered(new Set(offeredResult.data.map((row) => row.service_type_id as string)));
      }
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [userId, attempt]);

  async function setRadius(value: string) {
    if (!userId) return;
    const km = value === 'all' ? null : Number(value);
    setError(null);
    const { error: saveError } = await supabase.from('providers').update({ radius_km: km }).eq('id', userId);
    if (saveError) {
      setError('No se pudo guardar el cambio. Inténtalo de nuevo.');
      return;
    }
    setProvider((current) => (current ? { ...current, radius_km: km } : current));
  }

  async function toggle(serviceId: string) {
    if (!userId || saving) return;
    const wasOffered = offered.has(serviceId);
    setSaving(serviceId);
    setError(null);
    const { error: saveError } = wasOffered
      ? await supabase
          .from('provider_services')
          .delete()
          .eq('provider_id', userId)
          .eq('service_type_id', serviceId)
      : await supabase
          .from('provider_services')
          .insert({ provider_id: userId, service_type_id: serviceId });
    setSaving(null);
    if (saveError) {
      setError('No se pudo guardar el cambio. Inténtalo de nuevo.');
      return;
    }
    setOffered((current) => {
      const next = new Set(current);
      if (wasOffered) next.delete(serviceId);
      else next.add(serviceId);
      return next;
    });
  }

  if (!loaded || (!services && !servicesFailed)) return <LoadingScreen />;

  return (
    <Screen>
      <BackLink />
      <Title>Mis servicios</Title>

      {error ? <ErrorText>{error}</ErrorText> : null}
      {!provider || servicesFailed ? (
        <Button
          label="Reintentar"
          onPress={() => {
            retryServices();
            setAttempt((n) => n + 1);
          }}
        />
      ) : null}

      {provider && services ? (
        <>
          <Subtitle>Marca los servicios que ofreces:</Subtitle>
          <View style={styles.list}>
            {services.map((service) => {
              const checked = offered.has(service.id);
              return (
                <Pressable
                  key={service.id}
                  accessibilityRole="checkbox"
                  aria-checked={checked}
                  aria-busy={saving === service.id}
                  onPress={() => void toggle(service.id)}
                  style={[styles.row, checked && styles.rowChecked]}>
                  <Text style={styles.icon}>{service.icon}</Text>
                  <View style={styles.rowText}>
                    <Text style={styles.rowTitle}>{service.name}</Text>
                    <Text style={styles.rowDetail}>{service.description}</Text>
                  </View>
                  <View style={[styles.box, checked && styles.boxChecked]}>
                    {checked ? <Text style={styles.check}>✓</Text> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>

          <Subtitle>¿Hasta qué distancia atiendes?</Subtitle>
          <Choice
            options={[
              { id: 'all', label: 'Sin límite' },
              { id: '5', label: '5 km' },
              { id: '10', label: '10 km' },
              { id: '20', label: '20 km' },
              { id: '50', label: '50 km' },
            ]}
            selected={[provider.radius_km ? String(provider.radius_km) : 'all']}
            onToggle={(value) => void setRadius(value)}
          />
          <Text style={styles.rowDetail}>
            Solo te avisaremos de solicitudes dentro de esa distancia, medida desde donde estés con la
            app abierta.
          </Text>
        </>
      ) : null}

    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: Colors.border,
  },
  rowChecked: { borderColor: Colors.primary, backgroundColor: Colors.primarySoft },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 16, fontWeight: '700', color: Colors.text },
  rowDetail: { fontSize: 13, color: Colors.textSecondary },
  icon: { fontSize: 28 },
  box: {
    width: 26,
    height: 26,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxChecked: { borderColor: Colors.primary, backgroundColor: Colors.primary },
  check: { color: '#fff', fontWeight: '800', fontSize: 16 },
});

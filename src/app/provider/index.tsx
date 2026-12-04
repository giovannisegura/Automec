import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, ErrorText, LoadingScreen, Screen, Subtitle, Title } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { useServiceTypes } from '@/lib/services';
import { supabase } from '@/lib/supabase';
import type { Provider, VerificationStatus } from '@/lib/types';

const STATUS: Record<VerificationStatus, { label: string; detail: string; color: string }> = {
  pending: {
    label: 'En revisión',
    detail: 'Estamos verificando tus datos. Te avisaremos cuando puedas recibir solicitudes.',
    color: Colors.warning,
  },
  approved: {
    label: 'Verificado',
    detail: 'Ya puedes recibir solicitudes de los servicios que ofreces.',
    color: Colors.success,
  },
  rejected: {
    label: 'No aprobado',
    detail: 'No pudimos verificar tus datos. Escríbenos para revisarlo.',
    color: Colors.danger,
  },
};

export default function ProviderHome() {
  const { session, signOut } = useAuth();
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
        .select('id, business_name, verification_status, is_available')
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

  const status = provider ? STATUS[provider.verification_status] : null;

  return (
    <Screen>
      <Title>{provider?.business_name || 'Mi negocio'}</Title>

      {status ? (
        <View style={styles.status}>
          <Text style={[styles.statusLabel, { color: status.color }]}>{status.label}</Text>
          <Text style={styles.statusDetail}>{status.detail}</Text>
        </View>
      ) : null}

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
        </>
      ) : null}

      <Button label="Cerrar sesión" variant="secondary" onPress={() => void signOut()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  status: { padding: Spacing.md, borderRadius: 12, backgroundColor: Colors.surface, gap: Spacing.xs },
  statusLabel: { fontSize: 16, fontWeight: '700' },
  statusDetail: { fontSize: 14, lineHeight: 20, color: Colors.text },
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

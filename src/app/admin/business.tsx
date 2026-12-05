import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import {
  BackLink,
  Button,
  Card,
  Detail,
  ErrorText,
  Field,
  LoadingScreen,
  Screen,
  Subtitle,
  Title,
} from '@/components/ui';
import { Colors } from '@/constants/theme';
import { formatSoles } from '@/lib/format';
import { loadSettings, type AppSettings, type Commission } from '@/lib/payments';
import { unwrap, usePolling } from '@/lib/polling';
import { supabase } from '@/lib/supabase';

type Form = { percent: string; yape: string; plin: string; account: string };

function toForm(settings: AppSettings): Form {
  return {
    percent: String(settings.commission_percent),
    yape: settings.pay_yape,
    plin: settings.pay_plin,
    account: settings.pay_account,
  };
}

/** Comisión de Automec y cobro a los proveedores. */
export default function AdminBusiness() {
  // Mientras no se edite, el formulario muestra lo guardado.
  const [draft, setDraft] = useState<Form | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  const { data, failed, refresh } = usePolling(async () => {
    const settings = await loadSettings();
    const commissions = unwrap(
      await supabase
        .from('commissions')
        .select('request_id, provider_id, amount, percent, fee, status, created_at'),
    ) as Commission[];
    const providers = unwrap(await supabase.rpc('admin_list_providers')) as {
      id: string;
      business_name: string;
      phone: string;
    }[];
    return { settings, commissions, providers };
  }, 20000);

  if (!data) {
    if (!failed) return <LoadingScreen />;
    return (
      <Screen>
        <BackLink />
        <ErrorText>No pudimos cargar los datos. Revisa tu conexión.</ErrorText>
        <Button label="Reintentar" onPress={refresh} />
      </Screen>
    );
  }

  const form = draft ?? toForm(data.settings);
  const edit = (change: Partial<Form>) => {
    setSaved(false);
    setDraft({ ...form, ...change });
  };

  async function save() {
    const percent = Number(form.percent.replace(',', '.'));
    if (!Number.isFinite(percent) || percent < 0 || percent > 50) {
      setError('La comisión debe ser un número entre 0 y 50.');
      return;
    }
    setBusy('save');
    setError('');
    const { error: failure } = await supabase.rpc('admin_update_settings', {
      percent,
      yape: form.yape.trim(),
      plin: form.plin.trim(),
      account: form.account.trim(),
    });
    setBusy('');
    if (failure) {
      setError('No se pudo guardar. Inténtalo de nuevo.');
      return;
    }
    setDraft(null);
    setSaved(true);
    refresh();
  }

  async function markPaid(providerId: string) {
    setBusy(providerId);
    setError('');
    const { error: failure } = await supabase.rpc('admin_mark_commissions_paid', {
      provider: providerId,
    });
    setBusy('');
    if (failure) setError('No se pudo registrar el pago. Inténtalo de nuevo.');
    refresh();
  }

  const total = data.commissions.reduce((sum, item) => sum + Number(item.amount), 0);
  const earned = data.commissions.reduce((sum, item) => sum + Number(item.fee), 0);
  const pending = data.commissions.filter((item) => item.status === 'pending');
  const debts = data.providers
    .map((provider) => {
      const own = pending.filter((item) => item.provider_id === provider.id);
      return { ...provider, count: own.length, fee: own.reduce((sum, item) => sum + Number(item.fee), 0) };
    })
    .filter((provider) => provider.fee > 0)
    .sort((a, b) => b.fee - a.fee);

  return (
    <Screen>
      <BackLink />
      <Title>Pagos y comisión</Title>

      <Card>
        <Text style={styles.heading}>Resumen</Text>
        <Detail label="Servicios terminados" value={String(data.commissions.length)} />
        <Detail label="Total movido entre choferes y proveedores" value={formatSoles(total)} />
        <Detail label="Comisión generada" value={formatSoles(earned)} />
        <Detail
          label="Comisión por cobrar"
          value={formatSoles(pending.reduce((sum, item) => sum + Number(item.fee), 0))}
        />
      </Card>

      <Card highlight>
        <Text style={styles.heading}>Comisión por servicio</Text>
        <Subtitle>
          Con 0 la app es gratis para los proveedores. Si la subes, se aplica solo a los servicios que
          terminen desde ese momento.
        </Subtitle>
        <Field
          label="Comisión (%)"
          value={form.percent}
          onChangeText={(text) => edit({ percent: text.replace(/[^\d.,]/g, '').slice(0, 5) })}
          keyboardType="decimal-pad"
          placeholder="0"
        />
        <Field
          label="Yape donde te pagan los proveedores"
          value={form.yape}
          onChangeText={(text) => edit({ yape: text })}
          keyboardType="phone-pad"
          placeholder="Ej. 987 654 321"
        />
        <Field
          label="Plin (opcional)"
          value={form.plin}
          onChangeText={(text) => edit({ plin: text })}
          keyboardType="phone-pad"
          placeholder="Ej. 987 654 321"
        />
        <Field
          label="Cuenta bancaria (opcional)"
          value={form.account}
          onChangeText={(text) => edit({ account: text })}
          placeholder="Banco, número de cuenta y titular"
        />
        {saved ? <Text style={styles.saved}>✓ Guardado</Text> : null}
        <Button label="Guardar" loading={busy === 'save'} disabled={busy !== ''} onPress={() => void save()} />
        <Text style={styles.note}>Pago con tarjeta dentro de la app: aún no activado.</Text>
      </Card>

      {error ? <ErrorText>{error}</ErrorText> : null}

      <Text style={styles.heading}>Proveedores que deben comisión ({debts.length})</Text>
      {debts.length === 0 ? <Subtitle>Nadie debe comisión por ahora.</Subtitle> : null}
      {debts.map((provider) => (
        <Card key={provider.id}>
          <Text style={styles.heading}>{provider.business_name || 'Sin nombre de negocio'}</Text>
          <Detail label="Celular" value={provider.phone} />
          <Detail label="Servicios por pagar" value={String(provider.count)} />
          <Text style={styles.debt}>{formatSoles(provider.fee)}</Text>
          <Button
            label="Ya me pagó: marcar como pagado"
            variant="secondary"
            loading={busy === provider.id}
            disabled={busy !== ''}
            onPress={() => void markPaid(provider.id)}
          />
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: 17, fontWeight: '800', color: Colors.text },
  debt: { fontSize: 28, fontWeight: '800', color: Colors.primary },
  saved: { fontSize: 15, fontWeight: '700', color: Colors.success },
  note: { fontSize: 13, color: Colors.textSecondary },
});

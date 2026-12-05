import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { Choice } from '@/components/choice';
import { BackLink, Button, Card, Detail, ErrorText, LoadingScreen, Screen, Subtitle, Title } from '@/components/ui';
import { Colors } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { formatSoles } from '@/lib/format';
import { loadSettings, PAY_METHODS, type Commission, type PayMethod } from '@/lib/payments';
import { unwrap, usePolling } from '@/lib/polling';
import { supabase } from '@/lib/supabase';

/** Qué formas de pago acepta el proveedor y cuánto debe de comisión. */
export default function ProviderPayments() {
  const { session } = useAuth();
  const userId = session?.user.id ?? '';
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const { data, failed, refresh } = usePolling(async () => {
    const provider = unwrap(
      await supabase.from('providers').select('pay_methods').eq('id', userId).maybeSingle(),
    ) as { pay_methods: string[] };
    const commissions = unwrap(
      await supabase
        .from('commissions')
        .select('request_id, provider_id, amount, percent, fee, status, created_at')
        .eq('provider_id', userId)
        .eq('status', 'pending'),
    ) as Commission[];
    const me = await supabase.from('profiles').select('created_at').eq('id', userId).maybeSingle();
    const joined = (me.data as { created_at?: string } | null)?.created_at ?? null;
    // Los primeros 3 meses desde el registro no se cobra comisión.
    const freeUntil = joined ? new Date(joined) : null;
    if (freeUntil) freeUntil.setMonth(freeUntil.getMonth() + 3);
    const free = freeUntil !== null && freeUntil.getTime() > Date.now();
    return { methods: provider.pay_methods, commissions, settings: await loadSettings(), freeUntil, free };
  }, 20000);

  if (!data) {
    if (!failed) return <LoadingScreen />;
    return (
      <Screen>
        <BackLink />
        <ErrorText>No pudimos cargar tus pagos. Revisa tu conexión.</ErrorText>
        <Button label="Reintentar" onPress={refresh} />
      </Screen>
    );
  }

  const { methods, commissions, settings, freeUntil, free } = data;
  const debt = commissions.reduce((sum, item) => sum + Number(item.fee), 0);

  async function toggle(id: PayMethod) {
    const next = methods.includes(id) ? methods.filter((item) => item !== id) : [...methods, id];
    setSaving(true);
    setError('');
    const { error: failure } = await supabase
      .from('providers')
      .update({ pay_methods: next })
      .eq('id', userId);
    setSaving(false);
    if (failure) setError('No se pudo guardar. Inténtalo de nuevo.');
    refresh();
  }

  return (
    <Screen>
      <BackLink />
      <Title>Pagos</Title>
      <Subtitle>
        El chofer te paga directamente a ti al terminar el trabajo. Marca qué formas de pago aceptas:
        se muestran junto a tus ofertas.
      </Subtitle>

      <Card>
        <Choice
          options={PAY_METHODS}
          selected={methods as PayMethod[]}
          locked={saving ? PAY_METHODS.map((method) => method.id) : ['cash']}
          onToggle={(id) => void toggle(id)}
        />
        <Text style={styles.note}>
          El efectivo siempre se acepta. {settings.card_enabled ? '' : 'El pago con tarjeta estará disponible próximamente.'}
        </Text>
      </Card>
      {error ? <ErrorText>{error}</ErrorText> : null}

      <Card highlight={debt > 0}>
        <Text style={styles.heading}>Comisión de Automec</Text>
        {free && freeUntil ? (
          <Text style={styles.text}>
            🎁 Tus primeros 3 meses son gratis: hasta el {freeUntil.toLocaleDateString('es-PE')} no
            pagas comisión. Todo lo que cobras es para ti.
          </Text>
        ) : null}
        {settings.commission_percent === 0 && debt === 0 ? (
          <Text style={styles.text}>
            {free
              ? 'Después, Automec cobrará una comisión por cada servicio terminado. Te avisaremos el porcentaje aquí antes de aplicarlo.'
              : 'Por ahora Automec no cobra comisión: todo lo que cobras es para ti. Te avisaremos aquí antes de aplicarla.'}
          </Text>
        ) : (free && debt === 0) ? (
          <Detail label="Comisión después del periodo gratis" value={`${settings.commission_percent} % por servicio`} />
        ) : (
          <>
            <Detail label="Comisión por servicio" value={`${settings.commission_percent} %`} />
            <Detail label="Servicios por pagar" value={String(commissions.length)} />
            <Text style={styles.debt}>{formatSoles(debt)}</Text>
            {debt > 0 ? (
              <>
                <Text style={styles.text}>Paga ese monto a Automec por cualquiera de estos medios:</Text>
                <Detail label="Yape" value={settings.pay_yape} />
                <Detail label="Plin" value={settings.pay_plin} />
                <Detail label="Cuenta" value={settings.pay_account} />
                <Text style={styles.note}>
                  Cuando confirmemos tu pago, este saldo volverá a cero.
                </Text>
              </>
            ) : (
              <Text style={styles.text}>Estás al día. ¡Gracias!</Text>
            )}
          </>
        )}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: 17, fontWeight: '800', color: Colors.text },
  text: { fontSize: 15, lineHeight: 21, color: Colors.text },
  note: { fontSize: 13, lineHeight: 18, color: Colors.textSecondary },
  debt: { fontSize: 34, fontWeight: '800', color: Colors.primary },
});

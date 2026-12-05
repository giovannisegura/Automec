import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Share, StyleSheet, Text } from 'react-native';

import { Choice } from '@/components/choice';
import { BackLink, Button, Card, ErrorText, Field, LoadingScreen, Screen, Subtitle, Title } from '@/components/ui';
import { OPERATOR } from '@/constants/legal';
import { Colors } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import type { ClaimKind } from '@/lib/claims';
import { supabase } from '@/lib/supabase';

const ARCO = ['Quiero una copia de mis datos', 'Quiero corregir un dato', 'Quiero que eliminen mis datos', 'No quiero que usen mis datos para…'];

/** Formulario único para pedir ayuda, presentar un reclamo o queja, y ejercer derechos sobre los datos. */
export default function ClaimForm() {
  const params = useLocalSearchParams<{ kind: string }>();
  const { session, profile } = useAuth();
  const isBook = params.kind === 'reclamo';
  const isArco = params.kind === 'arco';

  const [kind, setKind] = useState<ClaimKind>(isBook ? 'reclamo' : isArco ? 'arco' : 'ayuda');
  const [name, setName] = useState(profile?.full_name ?? '');
  const [dni, setDni] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [email, setEmail] = useState(session?.user.email ?? '');
  const [subject, setSubject] = useState('');
  const [amount, setAmount] = useState('');
  const [detail, setDetail] = useState('');
  const [request, setRequest] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [code, setCode] = useState('');

  if (!session || !profile) return <LoadingScreen />;

  const title = isBook ? 'Libro de Reclamaciones' : isArco ? 'Mis datos personales' : 'Pedir ayuda';

  async function submit() {
    if (name.trim().length < 3) return setError('Escribe tu nombre completo.');
    if ((isBook || isArco) && !/^\d{8,9}$/.test(dni)) return setError('Escribe tu número de DNI o carné de extranjería.');
    if (isBook && address.trim().length < 5) return setError('Escribe tu domicilio.');
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Escribe un correo válido para enviarte la respuesta.');
    if (detail.trim().length < 10) return setError('Cuéntanos con más detalle qué pasó o qué necesitas.');
    if (isBook && request.trim().length < 3) return setError('Escribe qué pides.');
    const value = amount ? Number(amount.replace(',', '.')) : null;
    if (value !== null && (!Number.isFinite(value) || value < 0 || value > 99999)) return setError('Revisa el monto.');

    setBusy(true);
    setError('');
    const { data, error: failure } = await supabase.rpc('file_claim', {
      kind,
      full_name: name.trim(),
      doc_number: dni,
      address: address.trim(),
      phone: phone.trim(),
      email: email.trim(),
      subject: subject.trim(),
      amount: value,
      detail: detail.trim(),
      request: request.trim(),
    });
    setBusy(false);
    if (failure || typeof data !== 'string') {
      return setError(
        failure?.message.includes('DEMASIADOS')
          ? 'Ya presentaste varias solicitudes hoy. Inténtalo mañana o escríbenos por correo.'
          : 'No se pudo enviar. Revisa tu conexión e inténtalo de nuevo.',
      );
    }
    setCode(data);
  }

  // Constancia para quien presentó la hoja: puede guardarla o enviársela a sí mismo.
  function share() {
    const lines = [
      isBook ? 'HOJA DE RECLAMACIÓN - Libro de Reclamaciones' : `Constancia de solicitud - ${title}`,
      `N.º ${code} · ${new Date().toLocaleString('es-PE')}`,
      `Proveedor: ${OPERATOR.legalName} · RUC ${OPERATOR.ruc}`,
      `Domicilio: ${OPERATOR.address}`,
      `Consumidor: ${name.trim()}${dni ? ` · Doc. ${dni}` : ''}`,
      address.trim() ? `Domicilio: ${address.trim()}` : '',
      `Contacto: ${phone.trim()} · ${email.trim()}`,
      isBook ? `Tipo: ${kind === 'queja' ? 'Queja' : 'Reclamo'}` : '',
      subject.trim() ? `Servicio: ${subject.trim()}${amount ? ` · S/ ${amount}` : ''}` : '',
      `Detalle: ${detail.trim()}`,
      request.trim() ? `Pedido: ${request.trim()}` : '',
    ];
    void Share.share({ message: lines.filter(Boolean).join('\n') }).catch(() => undefined);
  }

  if (code) {
    return (
      <Screen>
        <Title>Recibido</Title>
        <Card highlight>
          <Text style={styles.code}>{code}</Text>
          <Text style={styles.text}>
            {isBook
              ? 'Registramos tu hoja de reclamación. Te responderemos en un plazo máximo de 15 días hábiles, aquí en "Ayuda" y a tu correo.'
              : isArco
                ? 'Registramos tu solicitud. Te responderemos dentro del plazo que establece la ley, aquí en "Ayuda" y a tu correo.'
                : 'Te responderemos lo antes posible, aquí en "Ayuda".'}
          </Text>
        </Card>
        <Button label="Guardar o compartir mi constancia" variant="secondary" onPress={share} />
        <Button label="Volver" onPress={() => router.back()} />
      </Screen>
    );
  }

  return (
    <Screen>
      <BackLink />
      <Title>{title}</Title>
      {isBook ? (
        <>
          <Subtitle>
            {OPERATOR.legalName} · RUC {OPERATOR.ruc}. {OPERATOR.address}.
          </Subtitle>
          <Choice
            options={[
              { id: 'reclamo', label: 'Reclamo (por el servicio)' },
              { id: 'queja', label: 'Queja (por la atención)' },
            ]}
            selected={[kind]}
            onToggle={(value) => setKind(value as ClaimKind)}
          />
        </>
      ) : isArco ? (
        <>
          <Subtitle>Elige qué necesitas y cuéntanos el detalle. Es gratuito.</Subtitle>
          <Choice
            options={ARCO.map((option) => ({ id: option, label: option }))}
            selected={ARCO.includes(subject) ? [subject] : []}
            onToggle={setSubject}
          />
        </>
      ) : (
        <Subtitle>Cuéntanos qué pasó. Mientras más detalle, más rápido te ayudamos.</Subtitle>
      )}

      <Field label="Nombre completo" value={name} onChangeText={setName} />
      {isBook || isArco ? (
        <Field
          label="DNI o carné de extranjería"
          value={dni}
          onChangeText={(text) => setDni(text.replace(/\D/g, '').slice(0, 9))}
          keyboardType="number-pad"
        />
      ) : null}
      {isBook ? <Field label="Domicilio" value={address} onChangeText={setAddress} /> : null}
      <Field label="Celular" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      <Field
        label="Correo"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
      />
      {isBook ? (
        <>
          <Field
            label="Servicio sobre el que reclamas"
            value={subject}
            onChangeText={setSubject}
            placeholder="Ej. Grúa del 5 de diciembre"
          />
          <Field
            label="Monto reclamado en S/ (si aplica)"
            value={amount}
            onChangeText={(text) => setAmount(text.replace(/[^\d.,]/g, ''))}
            keyboardType="decimal-pad"
          />
        </>
      ) : null}
      <Field
        label={isBook ? 'Detalle del reclamo o queja' : 'Detalle'}
        value={detail}
        onChangeText={(text) => setDetail(text.slice(0, 2000))}
        multiline
      />
      {isBook ? (
        <Field
          label="¿Qué pides?"
          value={request}
          onChangeText={(text) => setRequest(text.slice(0, 1000))}
          placeholder="Ej. Que revisen la cuenta de ese proveedor"
          multiline
        />
      ) : null}

      {error ? <ErrorText>{error}</ErrorText> : null}
      <Button label="Enviar" loading={busy} onPress={() => void submit()} />
      {isBook ? (
        <Text style={styles.small}>
          Automec no presta ni cobra el servicio de auxilio: las devoluciones se piden al proveedor
          que lo realizó. Presentar un reclamo no impide acudir a otras vías ni es requisito para
          denunciar ante Indecopi.
        </Text>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  code: { fontSize: 26, fontWeight: '800', letterSpacing: 1, color: Colors.primary },
  text: { fontSize: 15, lineHeight: 21, color: Colors.text },
  small: { fontSize: 12, lineHeight: 17, color: Colors.textSecondary },
});

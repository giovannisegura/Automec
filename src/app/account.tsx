import { Link, Redirect, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { CheckRow } from '@/components/consent';
import {
  BackLink,
  Button,
  Card,
  Detail,
  ErrorText,
  LoadingScreen,
  Screen,
  Title,
} from '@/components/ui';
import { OPERATOR } from '@/constants/legal';
import { Colors } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { removeDocuments } from '@/lib/documents';
import { removeProfilePhoto } from '@/lib/photo';
import { removeRequestPhotos } from '@/lib/request-photo';
import { supabase } from '@/lib/supabase';

export default function Account() {
  const { loading, session, profile, reloadProfile, signOut } = useAuth();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (loading) return <LoadingScreen />;
  if (!session || !profile) return <Redirect href="/" />;

  async function setMarketing(value: boolean) {
    await supabase.rpc('set_marketing_opt_in', { value });
    await reloadProfile();
  }

  async function deleteAccount() {
    setBusy(true);
    setError(null);
    const { error: rpcError } = await supabase.rpc('delete_my_account');
    if (rpcError) {
      setBusy(false);
      setConfirming(false);
      setError(
        rpcError.message.includes('SERVICIO_EN_CURSO')
          ? 'Tienes un servicio en curso. Termínalo o cancélalo antes de eliminar tu cuenta.'
          : 'No se pudo eliminar la cuenta. Revisa tu conexión e inténtalo de nuevo.',
      );
      return;
    }
    // La cuenta ya no existe en el servidor: solo queda cerrar la sesión de este dispositivo.
    // Con la cuenta ya eliminada, se borran también las fotos de sus documentos.
    if (session) {
      await removeDocuments(session.user.id).catch(() => undefined);
      await removeProfilePhoto(session.user.id).catch(() => undefined);
      await removeRequestPhotos(session.user.id).catch(() => undefined);
    }
    await supabase.auth.signOut({ scope: 'local' });
  }

  return (
    <Screen>
      <BackLink />
      <Title>Mi cuenta</Title>

      {profile.role !== 'admin' ? (
        <Card highlight={!profile.photo_path}>
          <View style={styles.photo}>
            <Avatar userId={session.user.id} size={84} version={profile.photo_path ?? ''} />
          </View>
          <Button
            label={profile.photo_path ? 'Cambiar mi foto' : 'Subir mi foto (obligatoria)'}
            variant={profile.photo_path ? 'secondary' : 'primary'}
            onPress={() => router.push('/photo')}
          />
        </Card>
      ) : null}

      <Card>
        <Detail label="Nombre" value={profile.full_name} />
        <Detail label="Correo" value={session.user.email ?? ''} />
        <Detail label="Celular" value={profile.phone} />
        <Detail
          label="Tipo de cuenta"
          value={
            profile.role === 'provider'
              ? 'Proveedor'
              : profile.role === 'admin'
                ? 'Administrador'
                : 'Chofer'
          }
        />
      </Card>

      <Card>
        <CheckRow
          label="Recibir novedades y promociones"
          checked={profile.marketing_opt_in}
          onChange={(value) => void setMarketing(value)}>
          Quiero recibir novedades y promociones de Automec.
        </CheckRow>
      </Card>

      <Card>
        <Link href="/legal/terms" style={styles.link}>
          Términos y Condiciones
        </Link>
        <Link href="/legal/privacy" style={styles.link}>
          Política de Privacidad
        </Link>
      </Card>

      {error ? <ErrorText>{error}</ErrorText> : null}

      <Button label="Cerrar sesión" variant="secondary" onPress={() => void signOut()} />

      {confirming ? (
        <Card>
          <Text style={styles.warning}>
            Se borrarán tu acceso y tus datos personales. Esta acción no se puede deshacer.
          </Text>
          <Button
            label="Sí, eliminar mi cuenta"
            onPress={() => void deleteAccount()}
            loading={busy}
          />
          <Button
            label="No, conservarla"
            variant="secondary"
            onPress={() => setConfirming(false)}
          />
        </Card>
      ) : (
        <Button
          label="Eliminar mi cuenta"
          variant="secondary"
          onPress={() => setConfirming(true)}
        />
      )}
      <Text style={styles.credit}>Automec es una aplicación de {OPERATOR.brand}</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  photo: { alignItems: 'center' },
  link: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.primary,
    paddingVertical: 6,
  },
  credit: { fontSize: 13, color: Colors.textSecondary, textAlign: 'center' },
  warning: { fontSize: 15, lineHeight: 21, color: Colors.text },
});

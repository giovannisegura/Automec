import * as ImagePicker from 'expo-image-picker';
import { Redirect } from 'expo-router';
import { useState } from 'react';
import { Platform, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { BackLink, Button, ErrorText, LoadingScreen, Screen, Subtitle, Title } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { uploadProfilePhoto } from '@/lib/photo';

/** Foto de la persona: obligatoria para pedir y para ofrecer servicios. */
export default function Photo() {
  const { loading, session, profile, reloadProfile } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);

  if (loading) return <LoadingScreen />;
  if (!session || !profile) return <Redirect href="/" />;
  const userId = session.user.id;

  async function pick(source: 'camera' | 'library') {
    setError('');
    const options: ImagePicker.ImagePickerOptions = {
      mediaTypes: ['images'],
      quality: 0.5,
      allowsEditing: true,
      aspect: [1, 1],
      cameraType: ImagePicker.CameraType.front,
    };
    let result: ImagePicker.ImagePickerResult;
    if (source === 'camera') {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        setError('Necesitamos permiso para usar la cámara. Actívalo en los ajustes del teléfono.');
        return;
      }
      result = await ImagePicker.launchCameraAsync(options);
    } else {
      result = await ImagePicker.launchImageLibraryAsync(options);
    }
    const asset = result.canceled ? null : result.assets[0];
    if (!asset) return;
    setBusy(true);
    try {
      await uploadProfilePhoto(userId, asset);
      await reloadProfile();
      setVersion((n) => n + 1);
    } catch {
      setError('No se pudo subir la foto. Revisa tu conexión e inténtalo de nuevo.');
    }
    setBusy(false);
  }

  return (
    <Screen>
      <BackLink />
      <Title>Tu foto</Title>
      <Subtitle>
        Por seguridad, todos en Automec tienen foto. Solo la verá la persona con la que hagas un
        servicio, para que puedan reconocerse.
      </Subtitle>
      <View style={{ alignItems: 'center', paddingVertical: 16 }}>
        <Avatar userId={userId} size={160} version={`${profile.photo_path ?? ''}${version}`} />
      </View>
      <Subtitle>Que se vea bien tu rostro, de frente, sin lentes oscuros ni gorra.</Subtitle>
      {error ? <ErrorText>{error}</ErrorText> : null}
      {Platform.OS !== 'web' ? (
        <Button
          label={profile.photo_path ? 'Tomar otra foto' : 'Tomar foto'}
          loading={busy}
          onPress={() => void pick('camera')}
        />
      ) : null}
      <Button
        label="Elegir de la galería"
        variant="secondary"
        loading={Platform.OS === 'web' && busy}
        disabled={busy}
        onPress={() => void pick('library')}
      />
    </Screen>
  );
}

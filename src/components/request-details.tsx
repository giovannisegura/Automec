import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text } from 'react-native';

import { Card, Detail } from '@/components/ui';
import { Colors } from '@/constants/theme';
import { requestPhotoUrl } from '@/lib/request-photo';
import type { ServiceRequest } from '@/lib/types';

/** Los datos de la solicitud: respuestas del servicio, referencia, vehículo y foto del problema. */
export function RequestDetails({ request, children }: { request: ServiceRequest; children?: React.ReactNode }) {
  const path = request.photo_path;
  const [photo, setPhoto] = useState<{ path: string; url: string | null } | null>(null);

  useEffect(() => {
    if (!path) return;
    let cancelled = false;
    requestPhotoUrl(path)
      .then((url) => {
        if (!cancelled) setPhoto({ path, url });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [path]);

  const url = photo && photo.path === path ? photo.url : null;
  return (
    <Card>
      {(request.details ?? []).map((detail) => (
        <Detail key={detail.label} label={detail.label} value={detail.value} />
      ))}
      <Detail label="Referencia" value={request.address} />
      <Detail label="Vehículo" value={request.vehicle} />
      <Detail label="Qué pasó" value={request.description} />
      {url ? (
        <>
          <Text style={styles.label}>Foto del problema</Text>
          <Image source={{ uri: url }} style={styles.photo} resizeMode="cover" accessibilityLabel="Foto del problema" />
        </>
      ) : null}
      {children}
    </Card>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 13, color: Colors.textSecondary },
  photo: { width: '100%', height: 220, borderRadius: 14, backgroundColor: Colors.surface },
});

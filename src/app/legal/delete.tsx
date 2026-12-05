import { StyleSheet, Text } from 'react-native';

import { BackLink, Screen, Title } from '@/components/ui';
import { OPERATOR } from '@/constants/legal';
import { Colors } from '@/constants/theme';

/** Página pública: cómo eliminar la cuenta y los datos (la pide Google Play). */
export default function DeleteAccountInfo() {
  return (
    <Screen>
      <BackLink />
      <Title>Eliminar tu cuenta de Automec</Title>
      <Text style={styles.text}>
        <Text style={styles.bold}>Desde la aplicación:{'\n'}</Text>
        1. Abre Automec e inicia sesión.{'\n'}
        2. Entra a “Mi cuenta”.{'\n'}
        3. Toca “Eliminar mi cuenta” y confirma.
      </Text>
      <Text style={styles.text}>
        <Text style={styles.bold}>Si no puedes entrar a la aplicación:{'\n'}</Text>
        Escribe a {OPERATOR.email} desde el correo con el que te registraste, con el asunto “Eliminar
        mi cuenta de Automec”.
      </Text>
      <Text style={styles.text}>
        <Text style={styles.bold}>Qué se elimina:{'\n'}</Text>
        Tu acceso (correo y contraseña), tu nombre, celular, número de documento, foto, documentos
        subidos y fotos de problemas.
      </Text>
      <Text style={styles.text}>
        <Text style={styles.bold}>Qué se conserva:{'\n'}</Text>
        Los registros de los servicios ya realizados (fecha, tipo de servicio y monto), sin datos
        que te identifiquen, por el tiempo que exijan las obligaciones legales. Los mensajes del chat
        se borran a los 30 días de terminado cada servicio.
      </Text>
      <Text style={styles.small}>
        {OPERATOR.legalName} · RUC {OPERATOR.ruc}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  text: { fontSize: 15, lineHeight: 23, color: Colors.text },
  bold: { fontWeight: '800' },
  small: { fontSize: 12, color: Colors.textSecondary },
});

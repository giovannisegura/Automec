import { Link } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors, Spacing } from '@/constants/theme';

type CheckRowProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Nombre corto para lectores de pantalla. */
  label: string;
  children: ReactNode;
};

/** Casilla con texto al lado; el texto puede contener enlaces. */
export function CheckRow({ checked, onChange, label, children }: CheckRowProps) {
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={label}
        aria-checked={checked}
        hitSlop={10}
        onPress={() => onChange(!checked)}
        style={[styles.box, checked && styles.boxChecked]}>
        {checked ? <Text style={styles.check}>✓</Text> : null}
      </Pressable>
      <Text style={styles.text}>{children}</Text>
    </View>
  );
}

export type Consents = {
  terms: boolean;
  privacy: boolean;
  providerDeclaration: boolean;
  marketing: boolean;
};

export const NO_CONSENTS: Consents = {
  terms: false,
  privacy: false,
  providerDeclaration: false,
  marketing: false,
};

/** Mensaje de lo que falta marcar, o null si está completo. */
export function missingConsent(consents: Consents, isProvider: boolean) {
  if (!consents.terms) return 'Debes aceptar los Términos y Condiciones para continuar.';
  if (!consents.privacy) return 'Debes aceptar la Política de Privacidad para continuar.';
  if (isProvider && !consents.providerDeclaration) {
    return 'Debes confirmar la declaración de proveedor para continuar.';
  }
  return null;
}

type ConsentListProps = {
  value: Consents;
  onChange: (value: Consents) => void;
  isProvider: boolean;
  /** Las novedades son opcionales y solo se preguntan al registrarse. */
  showMarketing?: boolean;
};

/** Las casillas que se deben marcar antes de usar Automec. */
export function ConsentList({ value, onChange, isProvider, showMarketing }: ConsentListProps) {
  const set = (patch: Partial<Consents>) => onChange({ ...value, ...patch });
  return (
    <View style={styles.list}>
      <CheckRow
        label="Acepto los Términos y Condiciones"
        checked={value.terms}
        onChange={(terms) => set({ terms })}>
        Soy mayor de 18 años y acepto los{' '}
        <Link href="/legal/terms" style={styles.link}>
          Términos y Condiciones
        </Link>
        . Entiendo que Automec solo me pone en contacto con proveedores independientes, que son
        los responsables del servicio que prestan.
      </CheckRow>

      <CheckRow
        label="Acepto la Política de Privacidad"
        checked={value.privacy}
        onChange={(privacy) => set({ privacy })}>
        Autorizo el tratamiento de mis datos personales, incluida mi ubicación, y que se compartan
        con la otra parte del servicio, según la{' '}
        <Link href="/legal/privacy" style={styles.link}>
          Política de Privacidad
        </Link>
        .
      </CheckRow>

      {isProvider ? (
        <CheckRow
          label="Declaración de proveedor"
          checked={value.providerDeclaration}
          onChange={(providerDeclaration) => set({ providerDeclaration })}>
          Declaro que trabajo de forma independiente, que cuento con las licencias, permisos y
          herramientas que exige la ley para los servicios que ofrezco, y que respondo por mi
          trabajo.
        </CheckRow>
      ) : null}

      {showMarketing ? (
        <CheckRow
          label="Recibir novedades y promociones"
          checked={value.marketing}
          onChange={(marketing) => set({ marketing })}>
          Opcional: quiero recibir novedades y promociones de Automec.
        </CheckRow>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.md },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.md },
  box: {
    width: 26,
    height: 26,
    marginTop: 1,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: Colors.textSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxChecked: { borderColor: Colors.primary, backgroundColor: Colors.primary },
  check: { color: '#fff', fontWeight: '800', fontSize: 16 },
  text: { flex: 1, fontSize: 14, lineHeight: 20, color: Colors.text },
  link: { color: Colors.primary, fontWeight: '700', textDecorationLine: 'underline' },
});

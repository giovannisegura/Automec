import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors, MaxContentWidth, Shadows, Spacing } from '@/constants/theme';

/** Contenedor de pantalla: respeta bordes del teléfono, teclado y permite desplazar. */
export function Screen({ children }: { children: ReactNode }) {
  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.content}>{children}</View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Title({ children }: { children: ReactNode }) {
  return <Text style={styles.title}>{children}</Text>;
}

export function Subtitle({ children }: { children: ReactNode }) {
  return <Text style={styles.subtitle}>{children}</Text>;
}

export function ErrorText({ children }: { children: ReactNode }) {
  return (
    <Text style={styles.error} accessibilityRole="alert">
      {children}
    </Text>
  );
}

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary';
  loading?: boolean;
  disabled?: boolean;
};

export function Button({ label, onPress, variant = 'primary', loading, disabled }: ButtonProps) {
  const primary = variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      aria-disabled={disabled || loading}
      aria-busy={loading}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        primary ? styles.buttonPrimary : styles.buttonSecondary,
        pressed && (primary ? styles.buttonPrimaryPressed : styles.buttonSecondaryPressed),
        (disabled || loading) && styles.buttonDisabled,
      ]}>
      {loading ? (
        <ActivityIndicator color={primary ? '#fff' : Colors.primary} />
      ) : (
        <Text style={[styles.buttonLabel, !primary && styles.buttonLabelSecondary]}>{label}</Text>
      )}
    </Pressable>
  );
}

export function Field({ label, secureTextEntry, ...input }: TextInputProps & { label: string }) {
  const [focused, setFocused] = useState(false);
  // En los campos de contraseña se puede ver lo escrito para evitar errores.
  const [hidden, setHidden] = useState(true);
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor="#9A9DA6"
          style={[
            styles.input,
            input.multiline && styles.inputMultiline,
            focused && styles.inputFocused,
            secureTextEntry && styles.inputWithToggle,
          ]}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          secureTextEntry={secureTextEntry && hidden}
          {...input}
        />
        {secureTextEntry ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Mostrar contraseña' : 'Ocultar contraseña'}
            hitSlop={8}
            onPress={() => setHidden((value) => !value)}
            style={styles.toggle}>
            <Text style={styles.toggleLabel}>{hidden ? 'Ver' : 'Ocultar'}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

/** Enlace "Volver" para las pantallas internas. */
export function BackLink() {
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={12}
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
      <Text style={styles.back}>‹ Volver</Text>
    </Pressable>
  );
}

export function Card({ children, highlight }: { children: ReactNode; highlight?: boolean }) {
  return <View style={[styles.card, highlight && styles.cardHighlight]}>{children}</View>;
}

/** Fila "etiqueta: valor" para mostrar detalles. */
export function Detail({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <View style={styles.detail}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

/** Logo de Automec con su nombre, para la cabecera de las pantallas principales. */
export function Brand({ large }: { large?: boolean }) {
  const size = large ? 72 : 36;
  return (
    <View style={[styles.brand, large && styles.brandLarge]}>
      <Image
        source={require('../../assets/images/logo.png')}
        style={{ width: size, height: size, borderRadius: size * 0.24 }}
        accessibilityLabel="Automec"
      />
      <Text style={[styles.brandName, large && styles.brandNameLarge]}>AUTOMEC</Text>
    </View>
  );
}

export function LoadingScreen() {
  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={Colors.primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  brandLarge: { flexDirection: 'column', gap: Spacing.md, paddingVertical: Spacing.lg },
  brandName: { fontSize: 17, fontWeight: '900', letterSpacing: 2.5, color: Colors.text },
  brandNameLarge: { fontSize: 26, letterSpacing: 6 },
  safe: { flex: 1, backgroundColor: Colors.background },
  scroll: { flexGrow: 1, alignItems: 'center', padding: Spacing.lg },
  content: { width: '100%', maxWidth: MaxContentWidth, gap: Spacing.md },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.background,
  },
  title: { fontSize: 30, lineHeight: 36, fontWeight: '800', letterSpacing: -0.6, color: Colors.text },
  subtitle: { fontSize: 16, lineHeight: 23, color: Colors.textSecondary },
  error: { fontSize: 14, lineHeight: 20, fontWeight: '500', color: Colors.danger },
  button: {
    minHeight: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
  },
  buttonPrimary: { backgroundColor: Colors.primary, boxShadow: Shadows.button },
  buttonPrimaryPressed: { backgroundColor: Colors.primaryPressed, transform: [{ scale: 0.98 }] },
  buttonSecondary: { backgroundColor: Colors.surface },
  buttonSecondaryPressed: { backgroundColor: Colors.border },
  buttonDisabled: { opacity: 0.45, boxShadow: 'none' },
  buttonLabel: { fontSize: 17, fontWeight: '700', letterSpacing: 0.2, color: '#fff' },
  buttonLabelSecondary: { color: Colors.text },
  back: { fontSize: 16, fontWeight: '700', color: Colors.primary },
  card: {
    padding: Spacing.md + 4,
    borderRadius: 20,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    boxShadow: Shadows.card,
    gap: Spacing.sm,
  },
  cardHighlight: { backgroundColor: Colors.primarySoft, borderColor: '#FFD3D8', boxShadow: 'none' },
  detail: { gap: 2 },
  detailLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: Colors.textSecondary,
  },
  detailValue: { fontSize: 16, lineHeight: 22, fontWeight: '500', color: Colors.text },
  field: { gap: Spacing.xs },
  fieldLabel: { fontSize: 14, fontWeight: '700', color: Colors.text },
  input: {
    minHeight: 54,
    borderWidth: 1.5,
    borderColor: 'transparent',
    borderRadius: 14,
    paddingHorizontal: Spacing.md,
    fontSize: 16,
    color: Colors.text,
    backgroundColor: Colors.surface,
  },
  inputWithToggle: { paddingRight: 84 },
  toggle: { position: 'absolute', right: Spacing.md, top: 0, bottom: 0, justifyContent: 'center' },
  toggleLabel: { fontSize: 14, fontWeight: '700', color: Colors.primary },
  inputFocused: { borderColor: Colors.primary, backgroundColor: Colors.background },
  inputMultiline: { minHeight: 90, paddingVertical: Spacing.sm, textAlignVertical: 'top' },
});

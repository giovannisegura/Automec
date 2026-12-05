import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors } from '@/constants/theme';

type Option<T extends string> = { id: T; label: string };
type Props<T extends string> = {
  options: Option<T>[];
  selected: T[];
  onToggle: (id: T) => void;
  /** Opciones que no se pueden quitar. */
  locked?: T[];
};

/** Fila de "pastillas" para elegir una o varias opciones. */
export function Choice<T extends string>({ options, selected, onToggle, locked = [] }: Props<T>) {
  return (
    <View style={styles.row}>
      {options.map((option) => {
        const on = selected.includes(option.id);
        return (
          <Pressable
            key={option.id}
            accessibilityRole="checkbox"
            accessibilityLabel={option.label}
            aria-checked={on}
            disabled={locked.includes(option.id)}
            onPress={() => onToggle(option.id)}
            style={[styles.pill, on && styles.on]}>
            <Text style={[styles.text, on && styles.textOn]}>
              {on ? '✓ ' : ''}
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  pill: {
    minHeight: 46,
    paddingHorizontal: 18,
    justifyContent: 'center',
    borderRadius: 23,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
  },
  on: { borderColor: Colors.primary, backgroundColor: Colors.primarySoft },
  text: { fontSize: 15, fontWeight: '700', color: Colors.textSecondary },
  textOn: { color: Colors.primary },
});

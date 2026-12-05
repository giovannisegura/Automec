import { StyleSheet, Text, View } from 'react-native';

import { Colors } from '@/constants/theme';
import type { RequestStatus } from '@/lib/types';

const STEPS: { status: RequestStatus; label: string }[] = [
  { status: 'accepted', label: 'Aceptada' },
  { status: 'en_route', label: 'En camino' },
  { status: 'in_progress', label: 'Trabajando' },
  { status: 'completed', label: 'Terminado' },
];

/** Barra de avance del servicio, como en las apps de taxi. */
export function StatusSteps({ status }: { status: RequestStatus }) {
  const current = STEPS.findIndex((step) => step.status === status);
  if (current < 0) return null;
  return (
    <View style={styles.row} accessibilityLabel={`Paso ${current + 1} de ${STEPS.length}`}>
      {STEPS.map((step, index) => {
        const done = index <= current;
        return (
          <View key={step.status} style={styles.step}>
            <View style={styles.track}>
              <View style={[styles.line, index === 0 && styles.hidden, done && styles.lineDone]} />
              <View style={[styles.dot, done && styles.dotDone, index === current && styles.dotNow]}>
                {index < current ? <Text style={styles.tick}>✓</Text> : null}
              </View>
              <View
                style={[
                  styles.line,
                  index === STEPS.length - 1 && styles.hidden,
                  index < current && styles.lineDone,
                ]}
              />
            </View>
            <Text style={[styles.label, done && styles.labelDone]} numberOfLines={1}>
              {step.label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', marginTop: 6 },
  step: { flex: 1, alignItems: 'center', gap: 6 },
  track: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' },
  line: { flex: 1, height: 4, backgroundColor: Colors.border },
  lineDone: { backgroundColor: Colors.primary },
  hidden: { opacity: 0 },
  dot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.background,
    borderWidth: 3,
    borderColor: Colors.border,
  },
  dotDone: { borderColor: Colors.primary, backgroundColor: Colors.primary },
  dotNow: { backgroundColor: Colors.background, borderWidth: 6 },
  tick: { fontSize: 12, fontWeight: '800', color: Colors.background, lineHeight: 14 },
  label: { fontSize: 11, fontWeight: '600', color: Colors.textSecondary },
  labelDone: { color: Colors.text, fontWeight: '800' },
});

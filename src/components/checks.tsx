import { StyleSheet, Text, View } from 'react-native';

import { Colors } from '@/constants/theme';
import { CHECKS, type Check } from '@/lib/documents';

type Props = { docTypes: string[]; checks?: Check[] };

/**
 * Qué documentos presentó una persona. Se muestran solo como checks:
 * la otra parte nunca ve los documentos.
 */
export function DocChecks({ docTypes, checks = CHECKS }: Props) {
  const has = checks.map((check) => check.types.every((type) => docTypes.includes(type)));
  const count = has.filter(Boolean).length;
  return (
    <View style={styles.box}>
      <Text style={styles.title}>
        Documentos presentados: {count} de {checks.length}
      </Text>
      <View style={styles.list}>
        {checks.map((check, index) => (
          <Text key={check.label} style={[styles.item, has[index] ? styles.yes : styles.no]}>
            {has[index] ? '✓' : '✗'} {check.label}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 6, padding: 12, borderRadius: 14, backgroundColor: Colors.surface },
  title: { fontSize: 12, fontWeight: '800', letterSpacing: 0.5, textTransform: 'uppercase', color: Colors.textSecondary },
  list: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 4 },
  item: { fontSize: 14, fontWeight: '700' },
  yes: { color: Colors.success },
  no: { color: Colors.textSecondary, fontWeight: '500' },
});

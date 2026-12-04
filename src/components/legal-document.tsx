import { StyleSheet, Text } from 'react-native';

import { BackLink, Screen, Title } from '@/components/ui';
import type { LegalSection } from '@/constants/legal';
import { Colors } from '@/constants/theme';

type Props = { title: string; version: string; sections: LegalSection[] };

/** Pantalla de lectura para los Términos y la Política de Privacidad. */
export function LegalDocument({ title, version, sections }: Props) {
  return (
    <Screen>
      <BackLink />
      <Title>{title}</Title>
      <Text style={styles.version}>Versión del {version}</Text>
      {sections.map((section) => (
        <Text key={section.title} style={styles.section}>
          <Text style={styles.heading}>
            {section.title}
            {'\n'}
          </Text>
          {section.paragraphs.join('\n\n')}
        </Text>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  version: { fontSize: 13, color: Colors.textSecondary },
  section: { fontSize: 15, lineHeight: 22, color: Colors.text },
  heading: { fontSize: 16, fontWeight: '700', lineHeight: 28 },
});

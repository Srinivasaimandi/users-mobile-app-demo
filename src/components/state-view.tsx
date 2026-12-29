import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui';
import { radius, space, useColors } from '@/theme';

/** An empty, not-found or error message, with ids `${testID}`, `-title`, `-text` and `-action` */
export function StateView({
  testID,
  title,
  text,
  actionLabel,
  onAction,
}: {
  testID: string;
  title: string;
  text: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const c = useColors();
  return (
    <View testID={testID} style={[styles.state, { borderColor: c.border, backgroundColor: c.surface }]}>
      <Text testID={`${testID}-title`} accessibilityRole="header" style={[styles.title, { color: c.text }]}>
        {title}
      </Text>
      <Text testID={`${testID}-text`} style={{ color: c.muted, textAlign: 'center' }}>
        {text}
      </Text>
      {actionLabel && onAction ? <Button testID={`${testID}-action`} title={actionLabel} variant="secondary" size="sm" onPress={onAction} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  state: { alignItems: 'center', gap: space.sm, padding: space.xl, borderWidth: 1, borderRadius: radius.lg },
  title: { fontSize: 17, fontWeight: '700' },
});

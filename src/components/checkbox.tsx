import { Pressable, StyleSheet, Text, View } from 'react-native';

import { radius, space, useColors } from '@/theme';

interface CheckboxProps {
  testID: string;
  /** true, false, or 'mixed' (some of a group) */
  checked: boolean | 'mixed';
  disabled?: boolean;
  /** What screen readers say, e.g. "Select Jane Smith" */
  accessibilityLabel: string;
  accessibilityHint?: string;
  /** Text shown next to the box */
  label?: string;
  onPress: () => void;
}

/** A checkbox with the platform's checkbox role and checked state, so tests and screen readers can read it */
export function Checkbox({ testID, checked, disabled = false, accessibilityLabel, accessibilityHint, label, onPress }: CheckboxProps) {
  const c = useColors();
  const on = checked !== false;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="checkbox"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      aria-checked={checked}
      aria-disabled={disabled}
      disabled={disabled}
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => [styles.wrap, pressed && { opacity: 0.7 }]}>
      <View
        style={[
          styles.box,
          {
            borderColor: on ? c.primary : c.borderStrong,
            backgroundColor: on ? c.primary : disabled ? c.subtle : c.surface,
            opacity: disabled ? 0.5 : 1,
          },
        ]}>
        {on ? <Text style={[styles.mark, { color: c.onPrimary }]}>{checked === 'mixed' ? '–' : '✓'}</Text> : null}
      </View>
      {label ? <Text style={[styles.label, { color: disabled ? c.muted : c.text }]}>{label}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 32 },
  box: { width: 22, height: 22, borderRadius: radius.sm, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  mark: { fontSize: 14, fontWeight: '800', lineHeight: 16 },
  label: { fontSize: 14, fontWeight: '600' },
});

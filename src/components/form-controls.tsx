import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Option } from '@/api/types';
import { radius, space, useColors } from '@/theme';

/** A label, the control, and its error (`errorTestID`) or hint under it */
export function Field({
  label,
  error,
  errorTestID,
  hint,
  hintTestID,
  right,
  children,
  testID,
}: {
  label: string;
  error?: string | null;
  errorTestID: string;
  hint?: string;
  hintTestID?: string;
  right?: ReactNode;
  children: ReactNode;
  testID?: string;
}) {
  const c = useColors();
  return (
    <View testID={testID} style={styles.field}>
      <View style={styles.labelRow}>
        <Text style={[styles.label, { color: c.text }]}>{label}</Text>
        {right}
      </View>
      {children}
      {error ? (
        <Text testID={errorTestID} accessibilityLiveRegion="polite" style={[styles.hint, { color: c.danger }]}>
          {error}
        </Text>
      ) : hint ? (
        <Text testID={hintTestID} style={[styles.hint, { color: c.muted }]}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

/** Looks like a text input; opens a picker when tapped */
export function PickerButton({
  value,
  placeholder,
  onPress,
  invalid,
  testID,
  valueTestID,
  accessibilityLabel,
  disabled,
}: {
  value: string | null;
  placeholder: string;
  onPress: () => void;
  invalid?: boolean;
  testID: string;
  valueTestID?: string;
  accessibilityLabel: string;
  disabled?: boolean;
}) {
  const c = useColors();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ text: value ?? placeholder }}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.picker,
        { backgroundColor: c.surface, borderColor: invalid ? c.danger : c.borderStrong },
        pressed && { backgroundColor: c.subtle },
        disabled && { opacity: 0.5 },
      ]}>
      <Text testID={valueTestID} numberOfLines={1} style={[styles.pickerText, { color: value ? c.text : c.muted }]}>
        {value ?? placeholder}
      </Text>
      <Text style={{ color: c.muted, fontSize: 12 }}>▾</Text>
    </Pressable>
  );
}

/**
 * One choice from a few (radios) or any number (checkboxes).
 * Each option is `${optionTestID}-${value}`, like the web form's `user-status-active`.
 */
export function ChoiceGroup({
  type,
  options,
  value,
  onChange,
  testID,
  optionTestID,
  invalid,
  horizontal = false,
}: {
  type: 'radio' | 'checkbox';
  options: Option[];
  value: string[];
  onChange: (value: string[]) => void;
  testID: string;
  optionTestID: string;
  invalid?: boolean;
  horizontal?: boolean;
}) {
  const c = useColors();
  return (
    <View
      testID={testID}
      accessibilityRole={type === 'radio' ? 'radiogroup' : undefined}
      style={[styles.group, horizontal && styles.groupRow, invalid && { borderColor: c.danger, borderWidth: 1, borderRadius: radius.md, padding: space.sm }]}>
      {options.map((option) => {
        const checked = value.includes(option.value);
        const toggle = () => {
          if (type === 'radio') onChange([option.value]);
          else onChange(checked ? value.filter((v) => v !== option.value) : [...value, option.value]);
        };
        return (
          <Pressable
            key={option.value}
            testID={`${optionTestID}-${option.value}`}
            accessibilityRole={type}
            accessibilityLabel={option.label}
            accessibilityState={{ checked }}
            onPress={toggle}
            hitSlop={4}
            style={({ pressed }) => [
              styles.choice,
              { borderColor: checked ? c.primary : c.border, backgroundColor: checked ? c.subtle : c.surface },
              pressed && { opacity: 0.8 },
            ]}>
            <View
              style={[
                type === 'radio' ? styles.radio : styles.checkbox,
                { borderColor: checked ? c.primary : c.borderStrong, backgroundColor: checked && type === 'checkbox' ? c.primary : 'transparent' },
              ]}>
              {checked ? (
                type === 'radio' ? (
                  <View style={[styles.radioDot, { backgroundColor: c.primary }]} />
                ) : (
                  <Text style={{ color: c.onPrimary, fontSize: 12, fontWeight: '800' }}>✓</Text>
                )
              ) : null}
            </View>
            <Text style={[styles.choiceText, { color: c.text }]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { fontSize: 14, fontWeight: '600' },
  hint: { fontSize: 13 },
  picker: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  pickerText: { flex: 1, fontSize: 16 },
  group: { gap: space.sm },
  groupRow: { flexDirection: 'row', flexWrap: 'wrap' },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 40,
    paddingHorizontal: space.md,
    borderWidth: 1,
    borderRadius: radius.md,
  },
  choiceText: { fontSize: 15 },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  checkbox: { width: 20, height: 20, borderRadius: 4, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});

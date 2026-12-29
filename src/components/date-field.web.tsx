import { useState } from 'react';
import { StyleSheet, TextInput } from 'react-native';

import { dateOfBirthRange } from '@/lib/user-options';
import { radius, space, useColors } from '@/theme';

import type { DateFieldProps } from './date-field';

/** In a browser there is no system date picker here, so the date is typed as YYYY-MM-DD */
export function DateField({ value, onChange, invalid }: DateFieldProps) {
  const c = useColors();
  const range = dateOfBirthRange();
  const [text, setText] = useState(value ?? '');
  return (
    <TextInput
      testID="user-dob-input"
      accessibilityLabel="Date of birth"
      placeholder={`YYYY-MM-DD, between ${range.min} and ${range.max}`}
      placeholderTextColor={c.muted}
      value={text}
      onChangeText={(next) => {
        setText(next);
        onChange(next.trim() || null);
      }}
      autoCorrect={false}
      style={[styles.input, { color: c.text, backgroundColor: c.surface, borderColor: invalid ? c.danger : c.borderStrong }]}
    />
  );
}

const styles = StyleSheet.create({
  input: { minHeight: 44, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space.md, fontSize: 16 },
});

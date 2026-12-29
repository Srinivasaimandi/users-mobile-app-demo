import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PickerButton } from '@/components/form-controls';
import { Button } from '@/components/ui';
import { dateOfBirthRange, describeDate, parseIsoDate, toIsoDate } from '@/lib/user-options';
import { radius, space, useColors } from '@/theme';

export interface DateFieldProps {
  value: string | null;
  onChange: (value: string | null) => void;
  invalid?: boolean;
}

/**
 * Date of birth with the system date picker: a dialog on Android, a wheel in a
 * sheet on iOS. Only dates for ages 16 to 100 can be picked.
 * (date-field.web.tsx is the browser version.)
 */
export function DateField({ value, onChange, invalid }: DateFieldProps) {
  const range = dateOfBirthRange();
  const min = parseIsoDate(range.min)!;
  const max = parseIsoDate(range.max)!;
  const current = (value && parseIsoDate(value)) || new Date(max.getFullYear() - 14, 0, 1);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [draft, setDraft] = useState(current);

  function open() {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: current,
        mode: 'date',
        minimumDate: min,
        maximumDate: max,
        onValueChange: (_event, date) => onChange(toIsoDate(date)),
      });
    } else {
      setDraft(current);
      setSheetOpen(true);
    }
  }

  return (
    <>
      <PickerButton
        testID="user-dob-input"
        valueTestID="user-dob-value"
        accessibilityLabel="Date of birth"
        value={value ? (describeDate(value) ?? value) : null}
        placeholder="Choose a date"
        invalid={invalid}
        onPress={open}
      />
      {Platform.OS === 'ios' ? (
        <DateSheet
          visible={sheetOpen}
          value={draft}
          min={min}
          max={max}
          onChange={setDraft}
          onCancel={() => setSheetOpen(false)}
          onDone={() => {
            onChange(toIsoDate(draft));
            setSheetOpen(false);
          }}
        />
      ) : null}
    </>
  );
}

function DateSheet({
  visible,
  value,
  min,
  max,
  onChange,
  onCancel,
  onDone,
}: {
  visible: boolean;
  value: Date;
  min: Date;
  max: Date;
  onChange: (date: Date) => void;
  onCancel: () => void;
  onDone: () => void;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onCancel}>
      <Pressable style={styles.backdrop} onPress={onCancel} accessibilityLabel="Cancel" />
      <View testID="user-dob-sheet" style={[styles.sheet, { backgroundColor: c.surface, paddingBottom: insets.bottom + space.md }]}>
        <View style={styles.bar}>
          <Button testID="user-dob-cancel" title="Cancel" variant="ghost" size="sm" onPress={onCancel} />
          <Text style={[styles.title, { color: c.text }]}>Date of birth</Text>
          <Button testID="user-dob-done" title="Done" size="sm" onPress={onDone} />
        </View>
        <DateTimePicker
          testID="user-dob-picker"
          value={value}
          mode="date"
          display="spinner"
          minimumDate={min}
          maximumDate={max}
          onValueChange={(_event, date) => onChange(date)}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(9, 9, 11, 0.4)' },
  sheet: { borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, paddingTop: space.sm },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.md },
  title: { fontSize: 16, fontWeight: '700' },
});

import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Option } from '@/api/types';
import { radius, space, useColors } from '@/theme';

interface SelectSheetProps {
  visible: boolean;
  title: string;
  options: Option[];
  value: string;
  onSelect: (value: string) => void;
  onClose: () => void;
  /** Base for the testIDs: `${testID}-sheet`, `${testID}-option-${value}` */
  testID: string;
}

/** A bottom sheet with one choice per row: the phone version of the web app's <select> filters. */
export function SelectSheet({ visible, title, options, value, onSelect, onClose, testID }: SelectSheetProps) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" testID={`${testID}-backdrop`} />
      <View testID={`${testID}-sheet`} style={[styles.sheet, { backgroundColor: c.surface, paddingBottom: insets.bottom + space.md }]}>
        <View style={[styles.handle, { backgroundColor: c.borderStrong }]} />
        <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>
          {title}
        </Text>
        <ScrollView>
          {options.map((option) => {
            const selected = option.value === value;
            return (
              <Pressable
                key={option.value || 'all'}
                testID={`${testID}-option-${option.value || 'all'}`}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={option.label}
                onPress={() => {
                  onSelect(option.value);
                  onClose();
                }}
                style={({ pressed }) => [styles.option, { borderColor: c.border }, pressed && { backgroundColor: c.subtle }]}>
                <Text style={[styles.optionText, { color: c.text }, selected && styles.optionSelected]}>{option.label}</Text>
                {selected ? <Text style={[styles.check, { color: c.focus }]}>✓</Text> : null}
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(9, 9, 11, 0.4)' },
  sheet: {
    maxHeight: '70%',
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingTop: space.sm,
  },
  handle: { width: 36, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: space.sm },
  title: { fontSize: 17, fontWeight: '700', paddingHorizontal: space.lg, paddingBottom: space.sm },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    paddingHorizontal: space.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  optionText: { fontSize: 16 },
  optionSelected: { fontWeight: '700' },
  check: { fontSize: 18, fontWeight: '700' },
});

import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui';
import { radius, space, useColors } from '@/theme';

interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** An in-app dialog rather than a system alert, with the same testIDs as the web app's confirm dialog */
export function ConfirmDialog({ visible, title, message, confirmLabel, busy = false, onConfirm, onCancel }: ConfirmDialogProps) {
  const c = useColors();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={busy ? undefined : onCancel}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={busy ? undefined : onCancel} accessibilityLabel="Cancel" />
        <View testID="confirm-dialog" accessibilityViewIsModal style={[styles.dialog, { backgroundColor: c.surface, borderColor: c.border }]}>
          <Text testID="confirm-title" accessibilityRole="header" style={[styles.title, { color: c.text }]}>
            {title}
          </Text>
          <Text testID="confirm-message" style={[styles.message, { color: c.muted }]}>
            {message}
          </Text>
          <View style={styles.buttons}>
            <Button testID="confirm-cancel" title="Cancel" variant="secondary" disabled={busy} onPress={onCancel} style={styles.button} />
            <Button testID="confirm-ok" title={confirmLabel} variant="danger" busy={busy} onPress={onConfirm} style={styles.button} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(9, 9, 11, 0.4)', justifyContent: 'center', padding: space.xl },
  dialog: { borderWidth: 1, borderRadius: radius.lg, padding: space.xl, gap: space.md, maxWidth: 420, width: '100%', alignSelf: 'center' },
  title: { fontSize: 18, fontWeight: '700' },
  message: { fontSize: 15, lineHeight: 21 },
  buttons: { flexDirection: 'row', gap: space.sm, marginTop: space.sm },
  button: { flex: 1 },
});

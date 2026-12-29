import { createContext, use, useCallback, useMemo, useRef, useState, type PropsWithChildren } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { radius, space, useColors } from '@/theme';

// Like the web app's toasts: they go away by themselves after 4 seconds
const TOAST_MS = 4000;

type Tone = 'success' | 'error';
interface ToastItem {
  id: number;
  text: string;
  tone: Tone;
}

const ToastContext = createContext<((text: string, tone?: Tone) => void) | null>(null);

export function useToast() {
  const value = use(ToastContext);
  if (!value) throw new Error('useToast must be used inside <ToastProvider>');
  return value;
}

export function ToastProvider({ children }: PropsWithChildren) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => setToasts((list) => list.filter((t) => t.id !== id)), []);

  const show = useCallback(
    (text: string, tone: Tone = 'success') => {
      const id = ++nextId.current;
      setToasts((list) => [...list.slice(-2), { id, text, tone }]);
      setTimeout(() => dismiss(id), TOAST_MS);
    },
    [dismiss],
  );

  const value = useMemo(() => show, [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <View testID="toasts" pointerEvents="box-none" style={[styles.stack, { bottom: insets.bottom + space.lg }]}>
        {toasts.map((toast) => (
          <Pressable
            key={toast.id}
            testID="toast"
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            accessibilityHint="Tap to dismiss"
            onPress={() => dismiss(toast.id)}
            style={[styles.toast, { backgroundColor: toast.tone === 'error' ? c.danger : c.primary }]}>
            <Text style={[styles.text, { color: toast.tone === 'error' ? '#ffffff' : c.onPrimary }]}>{toast.text}</Text>
          </Pressable>
        ))}
      </View>
    </ToastContext.Provider>
  );
}

const styles = StyleSheet.create({
  stack: { position: 'absolute', left: space.lg, right: space.lg, gap: space.sm, alignItems: 'center' },
  toast: {
    maxWidth: 480,
    width: '100%',
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  text: { fontSize: 15, fontWeight: '600' },
});

import type { ReactNode, Ref } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type TextInputInstance,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import { radius, space, useColors } from '@/theme';

// ---------- Button ----------

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

interface ButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  title: string;
  variant?: ButtonVariant;
  size?: 'md' | 'sm';
  /** Shows a spinner and disables the button, like the web app's busy buttons */
  busy?: boolean;
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function Button({ title, variant = 'primary', size = 'md', busy = false, disabled, icon, style, ...rest }: ButtonProps) {
  const c = useColors();
  const isDisabled = disabled || busy;
  const palette = {
    primary: { bg: c.primary, fg: c.onPrimary, border: c.primary },
    secondary: { bg: c.surface, fg: c.text, border: c.borderStrong },
    ghost: { bg: 'transparent', fg: c.text, border: 'transparent' },
    danger: { bg: c.danger, fg: '#ffffff', border: c.danger },
  }[variant];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: isDisabled, busy }}
      disabled={isDisabled}
      hitSlop={size === 'sm' ? 6 : 0}
      style={({ pressed }) => [
        styles.button,
        size === 'sm' && styles.buttonSm,
        { backgroundColor: palette.bg, borderColor: palette.border },
        pressed && !isDisabled && { opacity: 0.8 },
        isDisabled && { opacity: 0.5 },
        style,
      ]}
      {...rest}>
      {busy ? <ActivityIndicator size="small" color={palette.fg} testID={rest.testID ? `${rest.testID}-spinner` : undefined} /> : icon}
      <Text style={[styles.buttonText, size === 'sm' && styles.buttonTextSm, { color: palette.fg }]}>{title}</Text>
    </Pressable>
  );
}

// ---------- Text field ----------

interface TextFieldProps extends Omit<TextInputProps, 'ref'> {
  ref?: Ref<TextInputInstance>;
  label: string;
  error?: string | null;
  hint?: string;
  right?: ReactNode;
}

export function TextField({ ref, label, error, hint, right, style, testID, ...rest }: TextFieldProps) {
  const c = useColors();
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: c.text }]}>{label}</Text>
      <View style={[styles.inputRow, { backgroundColor: c.surface, borderColor: error ? c.danger : c.borderStrong }]}>
        <TextInput
          ref={ref}
          testID={testID}
          accessibilityLabel={label}
          placeholderTextColor={c.muted}
          style={[styles.input, { color: c.text }, style]}
          {...rest}
        />
        {right}
      </View>
      {error ? (
        <Text testID={testID ? `${testID.replace(/-input$/, '')}-error` : undefined} style={[styles.hint, { color: c.danger }]}>
          {error}
        </Text>
      ) : hint ? (
        <Text style={[styles.hint, { color: c.muted }]}>{hint}</Text>
      ) : null}
    </View>
  );
}

// ---------- Banner ----------

export function Banner({ tone, children, testID }: { tone: 'error' | 'info' | 'success'; children: ReactNode; testID?: string }) {
  const c = useColors();
  const palette = {
    error: { bg: c.dangerBg, border: c.dangerBorder, fg: c.danger },
    info: { bg: c.infoBg, border: c.infoBorder, fg: c.info },
    success: { bg: c.successBg, border: c.success, fg: c.success },
  }[tone];
  return (
    <View
      testID={testID}
      accessibilityRole={tone === 'error' ? 'alert' : undefined}
      accessibilityLiveRegion="polite"
      style={[styles.banner, { backgroundColor: palette.bg, borderColor: palette.border }]}>
      <Text style={[styles.bannerText, { color: palette.fg }]}>{children}</Text>
    </View>
  );
}

// ---------- Badge ----------

export function Badge({ label, tone = 'neutral', testID }: { label: string; tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info'; testID?: string }) {
  const c = useColors();
  const palette = {
    neutral: { bg: c.subtle, fg: c.muted },
    success: { bg: c.successBg, fg: c.success },
    warning: { bg: c.warningBg, fg: c.warning },
    danger: { bg: c.dangerBg, fg: c.danger },
    info: { bg: c.infoBg, fg: c.info },
  }[tone];
  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }]}>
      <Text testID={testID} style={[styles.badgeText, { color: palette.fg }]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 44,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  buttonSm: { minHeight: 34, paddingHorizontal: space.md },
  buttonText: { fontSize: 16, fontWeight: '600' },
  buttonTextSm: { fontSize: 14 },
  field: { gap: 6 },
  label: { fontSize: 14, fontWeight: '600' },
  inputRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: radius.md },
  input: { flex: 1, minHeight: 44, paddingHorizontal: space.md, fontSize: 16 },
  hint: { fontSize: 13 },
  banner: { borderWidth: 1, borderRadius: radius.md, padding: space.md },
  bannerText: { fontSize: 14, lineHeight: 20 },
  badge: { borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2, alignSelf: 'flex-start' },
  badgeText: { fontSize: 12, fontWeight: '600' },
});

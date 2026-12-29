import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { checkPassword } from '@/lib/password-rules';
import { radius, space, useColors } from '@/theme';

/** The frame of the signed-out screens: a title, a line under it, and a card */
export function AuthLayout({
  title,
  subtitle,
  subtitleTestID,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  subtitleTestID?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const c = useColors();
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: c.bg }]} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Text testID="page-title" accessibilityRole="header" style={[styles.title, { color: c.text }]}>
              {title}
            </Text>
            {subtitle ? (
              <Text testID={subtitleTestID} style={[styles.subtitle, { color: c.muted }]}>
                {subtitle}
              </Text>
            ) : null}
          </View>
          <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>{children}</View>
          {footer}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** The password rules, ticked off as you type, like the web app's checklist */
export function PasswordChecklist({ password, username }: { password: string; username: string }) {
  const c = useColors();
  return (
    <View testID="password-rules" accessibilityLabel="Password rules" style={[styles.rules, { backgroundColor: c.subtle }]}>
      {checkPassword(password, username).map((rule) => (
        <View
          key={rule.id}
          testID={`password-rule-${rule.id}`}
          accessible
          accessibilityLabel={`${rule.label}: ${rule.met ? 'done' : 'not yet'}`}
          accessibilityState={{ checked: rule.met }}
          style={styles.rule}>
          <Text style={{ color: rule.met ? c.success : c.muted, fontWeight: '700', width: 16 }}>{rule.met ? '✓' : '•'}</Text>
          <Text style={{ color: rule.met ? c.text : c.muted, fontSize: 14 }}>{rule.label}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: space.lg, gap: space.lg, maxWidth: 480, width: '100%', alignSelf: 'center' },
  header: { alignItems: 'center', gap: space.sm, marginTop: space.xl },
  title: { fontSize: 24, fontWeight: '700', textAlign: 'center' },
  subtitle: { fontSize: 15, textAlign: 'center' },
  card: { borderWidth: 1, borderRadius: radius.lg, padding: space.lg, gap: space.lg },
  rules: { borderRadius: radius.md, padding: space.md, gap: 4 },
  rule: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});

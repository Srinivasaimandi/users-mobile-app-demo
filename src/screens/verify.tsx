import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError } from '@/api/client';
import { InboxSheet } from '@/components/inbox-sheet';
import { Banner, Button, TextField } from '@/components/ui';
import { useSession } from '@/session';
import { radius, space, useColors } from '@/theme';

// These end the sign-in attempt; the person has to enter their password again
const FATAL_CODES = ['CHALLENGE_INVALID', 'TOO_MANY_ATTEMPTS', 'ACCOUNT_DELETED'];

export default function VerifyScreen() {
  const c = useColors();
  const { pending, verify, resend, cancelTwoFactor } = useSession();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<{ text: string; fatal: boolean } | null>(null);
  const [info, setInfo] = useState<string | null>(pending?.message ?? null);
  const [inboxOpen, setInboxOpen] = useState(false);

  // Leaving this screen (Back, or Android's back gesture) cancels the two-step sign-in
  useEffect(() => cancelTwoFactor, [cancelTwoFactor]);

  if (!pending) return null;

  // Cancelling takes this screen away (it exists only while a code is awaited)
  function back() {
    cancelTwoFactor();
  }

  async function submit() {
    const trimmed = code.replace(/\s/g, '');
    if (!/^\d{6}$/.test(trimmed)) {
      setError({ text: 'Enter the 6-digit code from the email.', fatal: false });
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await verify(trimmed);
    } catch (e) {
      const apiError = e instanceof ApiError ? e : null;
      setError({ text: apiError?.message ?? 'Something went wrong. Try again.', fatal: FATAL_CODES.includes(apiError?.code ?? '') });
      setCode('');
    } finally {
      setBusy(false);
    }
  }

  async function sendAgain() {
    setResending(true);
    setError(null);
    try {
      setInfo(await resend());
    } catch (e) {
      const apiError = e instanceof ApiError ? e : null;
      setError({ text: apiError?.message ?? 'Something went wrong. Try again.', fatal: FATAL_CODES.includes(apiError?.code ?? '') });
    } finally {
      setResending(false);
    }
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: c.bg }]} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Text testID="page-title" accessibilityRole="header" style={[styles.title, { color: c.text }]}>
              Check your email
            </Text>
            <Text style={[styles.subtitle, { color: c.muted }]}>Two-step verification is on for this account.</Text>
          </View>

          <View testID="verify-form" style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
            {info && !error ? (
              <Banner tone="info" testID="verify-notice">
                {info}
              </Banner>
            ) : null}
            {error ? (
              <Banner tone="error" testID="login-error">
                {error.text}
              </Banner>
            ) : null}

            <TextField
              label="6-digit code"
              testID="code-input"
              value={code}
              onChangeText={(text) => setCode(text.replace(/[^\d]/g, '').slice(0, 6))}
              keyboardType="number-pad"
              textContentType="oneTimeCode"
              autoComplete="one-time-code"
              maxLength={6}
              autoFocus
              returnKeyType="go"
              onSubmitEditing={submit}
              editable={!busy && !error?.fatal}
              style={styles.codeInput}
              hint={`Sent to ${pending.email}. The code works for 5 minutes.`}
            />

            {error?.fatal ? (
              <Button testID="verify-back" title="Sign in again" onPress={back} />
            ) : (
              <>
                <Button testID="verify-submit" title={busy ? 'Checking…' : 'Verify'} busy={busy} onPress={submit} />
                <View style={styles.actions}>
                  <Button testID="resend-code" title="Send a new code" variant="ghost" size="sm" busy={resending} disabled={busy} onPress={sendAgain} />
                  <Button testID="open-inbox-link" title="Open inbox" variant="ghost" size="sm" onPress={() => setInboxOpen(true)} />
                </View>
                <Button testID="verify-back" title="Use a different account" variant="secondary" disabled={busy} onPress={back} />
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <InboxSheet
        visible={inboxOpen}
        serverUrl={pending.serverUrl}
        workspace={pending.workspace}
        onClose={() => setInboxOpen(false)}
        onUseCode={(value) => {
          setCode(value);
          setInboxOpen(false);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: space.lg, gap: space.lg, maxWidth: 480, width: '100%', alignSelf: 'center' },
  header: { alignItems: 'center', gap: space.sm, marginTop: space.xl },
  title: { fontSize: 24, fontWeight: '700' },
  subtitle: { fontSize: 15, textAlign: 'center' },
  card: { borderWidth: 1, borderRadius: radius.lg, padding: space.lg, gap: space.lg },
  codeInput: { fontSize: 24, letterSpacing: 8, fontWeight: '600' },
  actions: { flexDirection: 'row', justifyContent: 'space-between', gap: space.sm },
});

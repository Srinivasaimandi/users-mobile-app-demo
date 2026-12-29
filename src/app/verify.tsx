import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, getMail } from '@/api/client';
import type { MailMessage } from '@/api/types';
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

  if (!pending) return null;

  function back() {
    cancelTwoFactor();
    if (router.canGoBack()) router.back();
    else router.replace('/sign-in');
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

/**
 * The server's fake inbox for this workspace (GET /api/mail), where sign-in
 * codes arrive. The phone version of the web app's /mail page.
 */
function InboxSheet({
  visible,
  serverUrl,
  workspace,
  onClose,
  onUseCode,
}: {
  visible: boolean;
  serverUrl: string;
  workspace: string;
  onClose: () => void;
  onUseCode: (code: string) => void;
}) {
  const c = useColors();
  const [messages, setMessages] = useState<MailMessage[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setMessages(null);
    setError(null);
    try {
      setMessages((await getMail(serverUrl, workspace)).filter((m) => m.code));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not load the inbox.');
    }
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onShow={load} onRequestClose={onClose}>
      <SafeAreaView testID="inbox" style={[styles.screen, { backgroundColor: c.bg }]} edges={['top', 'bottom']}>
        <View style={[styles.inboxHeader, { borderColor: c.border }]}>
          <Text accessibilityRole="header" style={[styles.inboxTitle, { color: c.text }]}>
            Inbox
          </Text>
          <View style={styles.actions}>
            <Button testID="inbox-refresh" title="Refresh" variant="ghost" size="sm" onPress={load} />
            <Button testID="inbox-close" title="Close" variant="secondary" size="sm" onPress={onClose} />
          </View>
        </View>
        <ScrollView contentContainerStyle={styles.inboxList}>
          <Text style={{ color: c.muted, fontSize: 13 }}>Workspace {workspace}. Newest first.</Text>
          {error ? (
            <Banner tone="error" testID="inbox-error">
              {error}
            </Banner>
          ) : messages === null ? (
            <ActivityIndicator testID="inbox-loading" />
          ) : messages.length === 0 ? (
            <Text testID="inbox-empty" style={{ color: c.muted }}>
              No sign-in codes yet.
            </Text>
          ) : (
            messages.map((message, index) => (
              <View key={message.id} testID="inbox-message" style={[styles.message, { backgroundColor: c.surface, borderColor: c.border }]}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.messageSubject, { color: c.text }]}>
                    {message.subject}
                    {index === 0 ? '  · latest' : ''}
                  </Text>
                  <Text style={{ color: c.muted, fontSize: 13 }}>
                    To {message.to} · {new Date(message.sentAt).toLocaleTimeString()}
                  </Text>
                  <Text testID="inbox-code" style={[styles.messageCode, { color: c.text }]}>
                    {message.code}
                  </Text>
                </View>
                <Button testID="inbox-use-code" title="Use" variant="secondary" size="sm" onPress={() => onUseCode(message.code!)} />
              </View>
            ))
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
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
  inboxHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: space.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  inboxTitle: { fontSize: 20, fontWeight: '700' },
  inboxList: { padding: space.lg, gap: space.md },
  message: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderWidth: 1, borderRadius: radius.lg, padding: space.md },
  messageSubject: { fontSize: 15, fontWeight: '600' },
  messageCode: { fontSize: 20, fontWeight: '700', letterSpacing: 2 },
});

import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ApiError, forgotPassword } from '@/api/client';
import { AuthLayout } from '@/components/auth-layout';
import { InboxSheet } from '@/components/inbox-sheet';
import { Banner, Button, TextField } from '@/components/ui';
import { goBack } from '@/lib/navigation';
import { tokenFromLink } from '@/lib/reset-link';
import { isValidEmail } from '@/lib/user-options';
import { useSession } from '@/session';
import { space, useColors } from '@/theme';

// A little longer than a sheet's slide-out animation
const SHEET_CLOSE_MS = 400;

/**
 * Forgot password (POST /api/forgot-password). The reset link goes to the
 * server's fake inbox; open it there to choose a new password. The answer is the
 * same whether or not the email has an account, like a real site.
 */
export default function ForgotPasswordScreen() {
  const c = useColors();
  const { settings } = useSession();
  const workspace = settings.workspace || undefined;
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const [inboxOpen, setInboxOpen] = useState(false);

  async function submit() {
    setError(null);
    const address = email.trim();
    if (!isValidEmail(address)) {
      setError(address ? 'Enter a valid email address.' : 'Enter your email address.');
      return;
    }
    setBusy(true);
    try {
      const { message } = await forgotPassword(settings.serverUrl, address, workspace);
      setSent(`${message} Check the inbox for ${address}.`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't send the link. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function openLink(link: string) {
    const token = tokenFromLink(link);
    setInboxOpen(false);
    // Navigate once the inbox has slid away: moving on while it's still closing
    // leaves it stuck on screen (and iOS won't navigate under a closing sheet)
    if (token) setTimeout(() => router.push({ pathname: '/reset-password', params: { token } }), SHEET_CLOSE_MS);
  }

  const where = workspace ? `workspace ${workspace}` : 'the default workspace (the sample users)';

  return (
    <AuthLayout
      title="Reset your password"
      subtitle={sent ? undefined : "Enter your account's email and we'll send you a link to choose a new password."}
      footer={
        <View style={styles.footer}>
          <Button testID="signin-link" title="Back to sign in" variant="ghost" size="sm" onPress={() => goBack('/sign-in')} />
        </View>
      }>
      {sent ? (
        <View testID="forgot-sent" style={{ gap: space.lg }}>
          <Banner tone="success" testID="forgot-sent-text">
            {sent}
          </Banner>
          <Text style={{ color: c.muted, fontSize: 14 }}>
            The email goes to the server&apos;s inbox for {where}. Open it, then tap Reset password.
          </Text>
          <Button testID="open-inbox-link" title="Open inbox" onPress={() => setInboxOpen(true)} />
          <Button testID="have-link-button" title="I have a link" variant="secondary" onPress={() => router.push('/reset-password')} />
          <Button testID="send-again-button" title="Use a different email" variant="ghost" onPress={() => setSent(null)} />
        </View>
      ) : (
        <View testID="forgot-form" style={{ gap: space.lg }}>
          {error ? (
            <Banner tone="error" testID="forgot-error">
              {error}
            </Banner>
          ) : null}
          <TextField
            label="Email"
            testID="forgot-email-input"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="send"
            onSubmitEditing={submit}
            editable={!busy}
            hint={`Looks for the account in ${where}.`}
          />
          <Button testID="forgot-submit" title={busy ? 'Sending…' : 'Send reset link'} busy={busy} onPress={submit} />
        </View>
      )}

      <InboxSheet
        visible={inboxOpen}
        serverUrl={settings.serverUrl}
        workspace={workspace}
        onClose={() => setInboxOpen(false)}
        onOpenLink={openLink}
      />
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  footer: { alignItems: 'center' },
});

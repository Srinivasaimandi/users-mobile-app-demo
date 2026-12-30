import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type TextInputInstance } from 'react-native';

import { ApiError, checkResetToken, resetPassword } from '@/api/client';
import { AuthLayout, PasswordChecklist } from '@/components/auth-layout';
import { Banner, Button, TextField } from '@/components/ui';
import { dismissTo, goBack } from '@/lib/navigation';
import type { AuthParamList } from '@/navigation/types';
import { passwordProblem } from '@/lib/password-rules';
import { tokenFromLink } from '@/lib/reset-link';
import { useSession } from '@/session';
import { space, useColors } from '@/theme';

type Check = { token: string; username: string } | { token: string; invalid: string };

/**
 * Choose a new password from a reset link: checks the link first
 * (GET /api/reset-password), then sets the password (POST) and goes back to sign in.
 * Opened without a link, it asks for one to be pasted.
 */
export default function ResetPasswordScreen() {
  const c = useColors();
  const { settings, showSignInNotice } = useSession();
  const navigation = useNavigation<NativeStackNavigationProp<AuthParamList, 'ResetPassword'>>();
  const tokenParam = useRoute<RouteProp<AuthParamList, 'ResetPassword'>>().params?.token;
  const token = typeof tokenParam === 'string' && tokenParam ? tokenParam : null;

  const [check, setCheck] = useState<Check | null>(null);
  const [pasted, setPasted] = useState('');
  const [pasteError, setPasteError] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<{ field: 'password' | 'confirm' | null; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const confirmRef = useRef<TextInputInstance>(null);

  // The link is checked once per token; until the answer comes, this one is "checking"
  const current = check && token && check.token === token ? check : null;

  useEffect(() => {
    if (!token) return;
    let live = true;
    checkResetToken(settings.serverUrl, token)
      .then(({ username }) => live && setCheck({ token, username }))
      .catch((e) => live && setCheck({ token, invalid: e instanceof ApiError ? e.message : "This reset link can't be used." }));
    return () => {
      live = false;
    };
  }, [token, settings.serverUrl]);

  function applyPastedLink() {
    const next = tokenFromLink(pasted);
    if (!next) {
      setPasteError('Paste the whole link from the email.');
      return;
    }
    setPasteError(null);
    navigation.setParams({ token: next });
  }

  async function submit(username: string) {
    if (!token) return;
    setError(null);
    const weak = passwordProblem(password, username);
    if (weak) {
      setError({ field: 'password', text: `${weak}.` });
      return;
    }
    if (confirm !== password) {
      setError({ field: 'confirm', text: "The passwords don't match." });
      return;
    }
    setBusy(true);
    try {
      const result = await resetPassword(settings.serverUrl, token, password);
      showSignInNotice(result.message, result.username);
      dismissTo('SignIn');
    } catch (e) {
      const apiError = e instanceof ApiError ? e : null;
      if (apiError?.field === 'token') setCheck({ token, invalid: apiError.message });
      else setError({ field: 'password', text: apiError?.message ?? "Couldn't change the password." });
    } finally {
      setBusy(false);
    }
  }

  const footer = (
    <View style={styles.footer}>
      <Button testID="signin-link" title="Back to sign in" variant="ghost" size="sm" onPress={() => dismissTo('SignIn')} />
    </View>
  );

  // No link yet: paste it
  if (!token) {
    return (
      <AuthLayout title="Choose a new password" subtitle="Paste the link from the reset email." subtitleTestID="reset-sub" footer={footer}>
        <View testID="reset-link-form" style={{ gap: space.lg }}>
          <TextField
            label="Reset link"
            testID="reset-link-input"
            value={pasted}
            onChangeText={(t) => {
              setPasted(t);
              setPasteError(null);
            }}
            error={pasteError}
            placeholder="http://…/reset-password.html?token=…"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            returnKeyType="go"
            onSubmitEditing={applyPastedLink}
          />
          <Button testID="reset-link-submit" title="Continue" onPress={applyPastedLink} />
          <Button testID="request-new-link" title="Send me a new link" variant="secondary" onPress={() => goBack({ name: 'ForgotPassword' })} />
        </View>
      </AuthLayout>
    );
  }

  if (!current) {
    return (
      <AuthLayout title="Choose a new password" subtitle="Checking the link…" subtitleTestID="reset-sub" footer={footer}>
        <ActivityIndicator testID="reset-loading" />
      </AuthLayout>
    );
  }

  if ('invalid' in current) {
    return (
      <AuthLayout title="Choose a new password" subtitle={current.invalid} subtitleTestID="reset-sub" footer={footer}>
        <View testID="reset-invalid" style={{ gap: space.lg }}>
          <Banner tone="error" testID="reset-error">
            {current.invalid}
          </Banner>
          <Button testID="request-new-link" title="Send me a new link" onPress={() => dismissTo('ForgotPassword')} />
        </View>
      </AuthLayout>
    );
  }

  const passwordToggle = (
    <Pressable
      testID="toggle-password"
      accessibilityRole="button"
      accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
      onPress={() => setShowPassword((v) => !v)}
      hitSlop={8}
      style={styles.inputAction}>
      <Text style={[styles.link, { color: c.muted }]}>{showPassword ? 'Hide' : 'Show'}</Text>
    </Pressable>
  );

  return (
    <AuthLayout
      title="Choose a new password"
      subtitle={`For ${current.username}. The new password must have:`}
      subtitleTestID="reset-sub"
      footer={footer}>
      <View testID="reset-form" style={{ gap: space.lg }}>
        {error && !error.field ? (
          <Banner tone="error" testID="reset-error">
            {error.text}
          </Banner>
        ) : null}
        <PasswordChecklist password={password} username={current.username} />
        <TextField
          label="New password"
          testID="reset-password-input"
          value={password}
          onChangeText={(t) => {
            setPassword(t);
            setError(null);
          }}
          error={error?.field === 'password' ? error.text : null}
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => confirmRef.current?.focus()}
          editable={!busy}
          right={passwordToggle}
        />
        <TextField
          ref={confirmRef}
          label="Confirm new password"
          testID="reset-confirm-input"
          value={confirm}
          onChangeText={(t) => {
            setConfirm(t);
            setError(null);
          }}
          error={error?.field === 'confirm' ? error.text : null}
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="go"
          onSubmitEditing={() => submit(current.username)}
          editable={!busy}
        />
        <Button testID="reset-submit" title={busy ? 'Saving…' : 'Change password'} busy={busy} onPress={() => submit(current.username)} />
      </View>
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  inputAction: { paddingHorizontal: space.md, minHeight: 44, justifyContent: 'center' },
  link: { fontSize: 14, fontWeight: '600' },
  footer: { alignItems: 'center' },
});

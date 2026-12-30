import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View, type TextInputInstance } from 'react-native';

import { ApiError, register } from '@/api/client';
import { AuthLayout, PasswordChecklist } from '@/components/auth-layout';
import { Banner, Button, TextField } from '@/components/ui';
import { goBack } from '@/lib/navigation';
import { passwordProblem } from '@/lib/password-rules';
import { isValidEmail } from '@/lib/user-options';
import { useSession } from '@/session';
import { space, useColors } from '@/theme';

type Field = 'name' | 'email' | 'username' | 'password' | 'confirm';

/**
 * Create an account (POST /api/register): always a viewer. Then back to sign in,
 * in the workspace the account was made in.
 */
export default function RegisterScreen() {
  const c = useColors();
  const { settings, saveSettings, showSignInNotice } = useSession();
  const emailRef = useRef<TextInputInstance>(null);
  const usernameRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const confirmRef = useRef<TextInputInstance>(null);

  const [values, setValues] = useState({ name: '', email: '', username: '', password: '', confirm: '' });
  const [twoFactor, setTwoFactor] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function set(field: Field, value: string) {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  }

  async function submit() {
    setFormError(null);
    const name = values.name.trim();
    const email = values.email.trim();
    const username = values.username.trim();
    // Same checks and wording as the web register page
    const found: Partial<Record<Field, string>> = {};
    if (!name) found.name = 'Name is required.';
    if (!email) found.email = 'Email is required.';
    else if (!isValidEmail(email)) found.email = 'Enter a valid email address.';
    if (!username) found.username = 'Username is required.';
    const weak = passwordProblem(values.password, username);
    if (weak) found.password = `${weak}.`;
    if (!values.confirm) found.confirm = 'Type the password again.';
    else if (values.confirm !== values.password) found.confirm = "The passwords don't match.";
    setErrors(found);
    if (Object.keys(found).length) return;

    setBusy(true);
    try {
      const result = await register(settings.serverUrl, { name, email, username, password: values.password, twoFactor }, settings.workspace || undefined);
      // The account lives in that workspace, so signing in has to go there too
      await saveSettings({ ...settings, workspace: result.workspace });
      showSignInNotice(`${result.message} Your account is in workspace ${result.workspace}.`, username);
      goBack({ name: 'SignIn' });
    } catch (e) {
      const apiError = e instanceof ApiError ? e : null;
      setFormError(apiError?.message ?? "Couldn't create the account.");
      const field = apiError?.field as Field | undefined;
      if (field && field in values) setErrors({ [field]: apiError!.message });
    } finally {
      setBusy(false);
    }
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
      title="Create an account"
      subtitle="You'll be a viewer: you can see users but not change them."
      footer={
        <View style={styles.footer}>
          <Text style={{ color: c.muted }}>Already have an account?</Text>
          <Button testID="signin-link" title="Sign in" variant="ghost" size="sm" onPress={() => goBack({ name: 'SignIn' })} />
        </View>
      }>
      <View testID="register-form" style={{ gap: space.lg }}>
        {formError ? (
          <Banner tone="error" testID="register-error">
            {formError}
          </Banner>
        ) : null}
        <TextField
          label="Name"
          testID="register-name-input"
          value={values.name}
          onChangeText={(t) => set('name', t)}
          error={errors.name}
          autoComplete="name"
          textContentType="name"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => emailRef.current?.focus()}
          editable={!busy}
        />
        <TextField
          ref={emailRef}
          label="Email"
          testID="register-email-input"
          value={values.email}
          onChangeText={(t) => set('email', t)}
          error={errors.email}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => usernameRef.current?.focus()}
          editable={!busy}
        />
        <TextField
          ref={usernameRef}
          label="Username"
          testID="register-username-input"
          value={values.username}
          onChangeText={(t) => set('username', t)}
          error={errors.username}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username-new"
          textContentType="username"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => passwordRef.current?.focus()}
          editable={!busy}
        />
        <TextField
          ref={passwordRef}
          label="Password"
          testID="register-password-input"
          value={values.password}
          onChangeText={(t) => set('password', t)}
          error={errors.password}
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
        <PasswordChecklist password={values.password} username={values.username.trim()} />
        <TextField
          ref={confirmRef}
          label="Confirm password"
          testID="register-confirm-input"
          value={values.confirm}
          onChangeText={(t) => set('confirm', t)}
          error={errors.confirm}
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="go"
          onSubmitEditing={submit}
          editable={!busy}
        />
        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.switchLabel, { color: c.text }]}>Two-step verification</Text>
            <Text style={{ color: c.muted, fontSize: 13 }}>Ask for a code from the inbox after the password.</Text>
          </View>
          <Switch
            testID="register-two-factor-checkbox"
            accessibilityLabel="Two-step verification"
            value={twoFactor}
            onValueChange={setTwoFactor}
            disabled={busy}
          />
        </View>
        <Button testID="register-submit" title={busy ? 'Creating account…' : 'Create account'} busy={busy} onPress={submit} />
      </View>
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  inputAction: { paddingHorizontal: space.md, minHeight: 44, justifyContent: 'center' },
  link: { fontSize: 14, fontWeight: '600' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  switchLabel: { fontSize: 15, fontWeight: '600' },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.xs },
});

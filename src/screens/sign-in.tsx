import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View, type TextInputInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, checkHealth } from '@/api/client';
import { Banner, Button, TextField } from '@/components/ui';
import { isValidWorkspaceName, normalizeServerUrl } from '@/lib/config';
import { push } from '@/lib/navigation';
import { useSession } from '@/session';
import { radius, space, useColors } from '@/theme';

// The web sign-in page offers the same account (public/index.html)
const DEMO_ACCOUNT = { username: 'srinivasaimandi', password: '$test123#' };

export default function SignInScreen() {
  const c = useColors();
  const { settings, notice, prefill, pending, saveSettings, signIn } = useSession();

  // A two-step sign-in: the code screen exists once it's pending, so open it then
  useEffect(() => {
    if (pending) push({ name: 'Verify' });
  }, [pending]);
  const passwordRef = useRef<TextInputInstance>(null);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ username?: string; password?: string }>({});

  // After registering or resetting a password, the username comes back filled in
  const [prefillSeen, setPrefillSeen] = useState(prefill?.seq ?? 0);
  if (prefill && prefill.seq !== prefillSeen) {
    setPrefillSeen(prefill.seq);
    setUsername(prefill.username);
    setPassword('');
    setError(null);
    setFieldErrors({});
  }

  const [showServer, setShowServer] = useState(false);
  const [serverUrl, setServerUrl] = useState(settings.serverUrl);
  const [workspace, setWorkspace] = useState(settings.workspace);

  // The server settings can change on the register screen (a new workspace)
  const [settingsSeen, setSettingsSeen] = useState(settings);
  if (settingsSeen !== settings) {
    setSettingsSeen(settings);
    setServerUrl(settings.serverUrl);
    setWorkspace(settings.workspace);
  }
  const [serverCheck, setServerCheck] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [checking, setChecking] = useState(false);

  const workspaceError = workspace.trim() && !isValidWorkspaceName(workspace.trim()) ? "Use 1-64 letters, digits, '-' or '_'" : null;

  async function applyServerSettings() {
    const next = { serverUrl: serverUrl || settings.serverUrl, workspace };
    if (next.serverUrl !== settings.serverUrl || next.workspace.trim() !== settings.workspace) {
      const saved = await saveSettings(next);
      setServerUrl(saved.serverUrl);
      return saved;
    }
    return settings;
  }

  async function testConnection() {
    setChecking(true);
    setServerCheck(null);
    const url = normalizeServerUrl(serverUrl);
    try {
      await checkHealth(url);
      setServerCheck({ tone: 'success', text: `Connected to ${url}` });
    } catch (e) {
      setServerCheck({ tone: 'error', text: e instanceof ApiError ? e.message : `Can't reach ${url}` });
    } finally {
      setChecking(false);
    }
  }

  async function submit() {
    const user = username.trim();
    const pass = password.trim();
    const errors = { username: user ? undefined : 'Enter your username', password: pass ? undefined : 'Enter your password' };
    setFieldErrors(errors);
    setError(null);
    if (errors.username || errors.password) return;
    if (workspaceError) {
      setShowServer(true);
      return;
    }

    setBusy(true);
    try {
      const server = await applyServerSettings();
      await signIn(user, pass, remember, server);
      // Two-step: the code screen opens from the effect above.
      // Signed in: the navigator switches to the users list by itself.
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: c.bg }]} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <View testID="logo" style={[styles.logo, { backgroundColor: c.primary }]}>
              <Text style={[styles.logoText, { color: c.onPrimary }]}>U</Text>
            </View>
            <Text testID="page-title" accessibilityRole="header" style={[styles.title, { color: c.text }]}>
              Sign in to Users App
            </Text>
            <Text style={[styles.subtitle, { color: c.muted }]}>Manage users and explore the demo API.</Text>
          </View>

          <View testID="login-form" style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
            {notice ? (
              <Banner tone="info" testID="login-notice">
                {notice}
              </Banner>
            ) : null}
            {error ? (
              <Banner tone="error" testID="login-error">
                {error}
              </Banner>
            ) : null}

            <TextField
              label="Username"
              testID="username-input"
              value={username}
              onChangeText={setUsername}
              error={fieldErrors.username}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="username"
              textContentType="username"
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
              submitBehavior="submit"
              editable={!busy}
            />
            <TextField
              ref={passwordRef}
              label="Password"
              testID="password-input"
              value={password}
              onChangeText={setPassword}
              error={fieldErrors.password}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="current-password"
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={submit}
              editable={!busy}
              right={
                <Pressable
                  testID="toggle-password"
                  accessibilityRole="button"
                  accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                  onPress={() => setShowPassword((v) => !v)}
                  hitSlop={8}
                  style={styles.inputAction}>
                  <Text style={[styles.link, { color: c.muted }]}>{showPassword ? 'Hide' : 'Show'}</Text>
                </Pressable>
              }
            />

            <View style={styles.switchRow}>
              <Text style={[styles.switchLabel, { color: c.text }]} onPress={() => setRemember((v) => !v)}>
                Remember me for 30 days
              </Text>
              <Switch
                testID="remember-me-checkbox"
                accessibilityLabel="Remember me"
                value={remember}
                onValueChange={setRemember}
                disabled={busy}
              />
            </View>

            <Button testID="login-submit" title={busy ? 'Signing in…' : 'Sign in'} busy={busy} onPress={submit} />
            <View style={styles.links}>
              <Button testID="forgot-password-link" title="Forgot password?" variant="ghost" size="sm" disabled={busy} onPress={() => push({ name: 'ForgotPassword' })} />
              <Button testID="register-link" title="Create an account" variant="ghost" size="sm" disabled={busy} onPress={() => push({ name: 'Register' })} />
            </View>
          </View>

          <View testID="demo-account" style={[styles.demo, { backgroundColor: c.subtle, borderColor: c.border }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.demoTitle, { color: c.muted }]}>Demo account</Text>
              <Text style={[styles.demoCreds, { color: c.text }]}>
                {DEMO_ACCOUNT.username} / {DEMO_ACCOUNT.password}
              </Text>
            </View>
            <Button
              testID="use-demo-account"
              title="Use"
              variant="secondary"
              size="sm"
              disabled={busy}
              onPress={() => {
                setUsername(DEMO_ACCOUNT.username);
                setPassword(DEMO_ACCOUNT.password);
                setFieldErrors({});
              }}
            />
          </View>

          <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
            <Pressable
              testID="server-settings-toggle"
              accessibilityRole="button"
              accessibilityState={{ expanded: showServer }}
              onPress={() => setShowServer((v) => !v)}
              style={styles.serverToggle}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.serverTitle, { color: c.text }]}>Server</Text>
                <Text testID="server-url" numberOfLines={1} style={[styles.serverValue, { color: c.muted }]}>
                  {settings.serverUrl}
                  {settings.workspace ? `  ·  ${settings.workspace}` : ''}
                </Text>
              </View>
              <Text style={[styles.link, { color: c.muted }]}>{showServer ? 'Hide' : 'Change'}</Text>
            </Pressable>

            {showServer ? (
              <View style={{ gap: space.md }}>
                <TextField
                  label="API address"
                  testID="server-url-input"
                  value={serverUrl}
                  onChangeText={(text) => {
                    setServerUrl(text);
                    setServerCheck(null);
                  }}
                  placeholder="http://192.168.1.10:9899"
                  hint="Where the users-app-demo server runs. On a phone, use your computer's network address."
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="url"
                />
                <TextField
                  label="Workspace (optional)"
                  testID="workspace-input"
                  value={workspace}
                  onChangeText={setWorkspace}
                  error={workspaceError}
                  placeholder="Leave empty for a fresh copy"
                  hint="Sign in to this workspace (x-workspace). Empty gives you a new copy of the sample users."
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                {serverCheck ? (
                  <Banner tone={serverCheck.tone} testID="server-check-result">
                    {serverCheck.text}
                  </Banner>
                ) : null}
                <View style={styles.serverButtons}>
                  <Button
                    testID="server-test-button"
                    title="Test connection"
                    variant="secondary"
                    size="sm"
                    busy={checking}
                    onPress={testConnection}
                  />
                  <Button
                    testID="server-save-button"
                    title="Save"
                    size="sm"
                    disabled={Boolean(workspaceError)}
                    onPress={async () => {
                      await applyServerSettings();
                      setShowServer(false);
                    }}
                  />
                </View>
              </View>
            ) : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: space.lg, gap: space.lg, maxWidth: 480, width: '100%', alignSelf: 'center' },
  header: { alignItems: 'center', gap: space.sm, marginTop: space.xl, marginBottom: space.sm },
  logo: { width: 48, height: 48, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  logoText: { fontSize: 24, fontWeight: '800' },
  title: { fontSize: 24, fontWeight: '700' },
  subtitle: { fontSize: 15 },
  card: { borderWidth: 1, borderRadius: radius.lg, padding: space.lg, gap: space.lg },
  inputAction: { paddingHorizontal: space.md, minHeight: 44, justifyContent: 'center' },
  link: { fontSize: 14, fontWeight: '600' },
  links: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -space.sm },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  switchLabel: { fontSize: 15, flex: 1 },
  demo: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderWidth: 1, borderRadius: radius.lg, padding: space.md },
  demoTitle: { fontSize: 12, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  demoCreds: { fontSize: 15, fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }) },
  serverToggle: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  serverTitle: { fontSize: 15, fontWeight: '600' },
  serverValue: { fontSize: 13 },
  serverButtons: { flexDirection: 'row', gap: space.sm, justifyContent: 'flex-end' },
});

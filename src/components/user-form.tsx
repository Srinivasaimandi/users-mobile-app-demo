import Slider from '@react-native-community/slider';
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApiError, createUser, updateUser, usernameAvailable } from '@/api/client';
import type { User } from '@/api/types';
import { AvatarField } from '@/components/avatar-field';
import { CountryPicker } from '@/components/country-picker';
import { DateField } from '@/components/date-field';
import { ChoiceGroup, Field, PickerButton } from '@/components/form-controls';
import { SelectSheet } from '@/components/select-sheet';
import { useToast } from '@/components/toast';
import { Banner, Button } from '@/components/ui';
import { labelOf, useReferenceData } from '@/lib/reference-data';
import { goBack } from '@/lib/navigation';
import { emitUserEvent } from '@/lib/user-events';
import {
  ACCESS_LEVELS,
  initialValues,
  LIMITS,
  toPayload,
  validateForm,
  yearsText,
  type FormErrors,
  type FormField,
  type UserFormValues,
} from '@/lib/user-options';
import { useSession } from '@/session';
import { radius, space, useColors } from '@/theme';

// Like the web form: the check starts a moment after typing stops
const USERNAME_CHECK_DELAY_MS = 400;

type UsernameState = 'idle' | 'checking' | 'available' | 'taken' | 'unknown';

/** Add a user (`user` is null) or edit one. The phone version of the web app's Add/Edit dialog. */
export function UserForm({ user }: { user: User | null }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const reference = useReferenceData();
  const { settings, session, me, refreshMe, handleAuthError } = useSession();
  const editing = user !== null;
  const scrollRef = useRef<ScrollViewInstance>(null);

  const [values, setValues] = useState<UserFormValues>(() => initialValues(user));
  const [errors, setErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [avatarChanged, setAvatarChanged] = useState(false);
  const [usernameState, setUsernameState] = useState<UsernameState>('idle');
  const [sheet, setSheet] = useState<'role' | 'country' | null>(null);
  const [countryName, setCountryName] = useState<string | null>(user?.country ? reference.countryName(user.country) : null);

  function set<K extends FormField>(field: K, value: UserFormValues[K]) {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  }

  // ---------- Username: checked with the server as you type ----------

  const username = values.username.trim();
  const usernameNeedsCheck = Boolean(username) && !(editing && username === user.username);

  function changeUsername(text: string) {
    set('username', text);
    const next = text.trim();
    setUsernameState(next && !(editing && next === user.username) ? 'checking' : 'idle');
  }

  useEffect(() => {
    if (!usernameNeedsCheck || !session) return;
    let live = true;
    const timer = setTimeout(async () => {
      try {
        const available = await usernameAvailable(settings.serverUrl, session.apiKey, username, user?.id);
        if (!live) return;
        setUsernameState(available ? 'available' : 'taken');
        if (!available) setErrors((prev) => ({ ...prev, username: `${username} is already taken.` }));
      } catch (error) {
        if (!live || handleAuthError(error)) return;
        // Saving still works; the server checks again
        setUsernameState('unknown');
      }
    }, USERNAME_CHECK_DELAY_MS);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [username, usernameNeedsCheck, session, settings.serverUrl, user?.id, handleAuthError]);

  const usernameStatus =
    usernameState === 'checking'
      ? 'Checking availability…'
      : usernameState === 'available'
        ? `${username} is available`
        : usernameState === 'unknown'
          ? "Couldn't check availability"
          : null;

  // ---------- Save ----------

  const saveBlocked = saving || usernameState === 'checking' || usernameState === 'taken';

  async function save() {
    if (!session) return;
    setFormError(null);
    const found = validateForm(values, editing);
    if (Object.keys(found).length) {
      setErrors(found);
      setFormError('Check the highlighted fields.');
      scrollRef.current?.scrollTo({ y: 0, animated: true });
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      const payload = toPayload(values, editing, avatarChanged);
      if (editing) {
        const updated = await updateUser(settings.serverUrl, session.apiKey, user.id, payload);
        emitUserEvent({ type: 'updated', user: updated });
        // Your own access level may have changed
        if (me && updated.id === me.id) await refreshMe();
        toast(`Saved changes to ${updated.name}`);
        goBack({ pathname: '/users/[id]', params: { id: String(updated.id) } });
      } else {
        const created = await createUser(settings.serverUrl, session.apiKey, payload);
        emitUserEvent({ type: 'created', user: created });
        toast(`Added ${created.name}`);
        goBack('/');
      }
    } catch (error) {
      if (handleAuthError(error)) return;
      const apiError = error instanceof ApiError ? error : null;
      setFormError(apiError?.message ?? 'Something went wrong. Try again.');
      const field = apiError?.field as FormField | undefined;
      if (field && field in values) setErrors({ [field]: apiError!.message });
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    } finally {
      setSaving(false);
    }
  }

  const roleOptions = [{ value: '', label: 'No role' }, ...reference.roles];

  return (
    <KeyboardAvoidingView style={[styles.screen, { backgroundColor: c.bg }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={100}>
      <ScrollView ref={scrollRef} testID="user-form" contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text testID="user-dialog-title" accessibilityRole="header" style={[styles.title, { color: c.text }]}>
          {editing ? 'Edit user' : 'Add user'}
        </Text>
        <Text style={{ color: c.muted, fontSize: 15 }}>{editing ? `Update ${user.name}'s details.` : 'They can sign in straight away.'}</Text>

        {formError ? (
          <Banner tone="error" testID="user-form-error">
            {formError}
          </Banner>
        ) : null}

        <Section title="Account">
          <Field label="Name" error={errors.name} errorTestID="user-name-error">
            <Input testID="user-name-input" label="Name" value={values.name} onChangeText={(t) => set('name', t)} invalid={!!errors.name} autoComplete="name" textContentType="name" />
          </Field>
          <Field label="Email" error={errors.email} errorTestID="user-email-error">
            <Input
              testID="user-email-input"
              label="Email"
              value={values.email}
              onChangeText={(t) => set('email', t)}
              invalid={!!errors.email}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="emailAddress"
            />
          </Field>
          <Field
            label="Username"
            error={errors.username}
            errorTestID="user-username-error"
            right={
              usernameStatus && !errors.username ? (
                <Text testID="user-username-status" style={{ fontSize: 13, color: usernameState === 'available' ? c.success : c.muted }}>
                  {usernameStatus}
                </Text>
              ) : null
            }>
            <Input
              testID="user-username-input"
              label="Username"
              value={values.username}
              onChangeText={changeUsername}
              invalid={!!errors.username}
              autoCapitalize="none"
              autoComplete="off"
            />
          </Field>
          <Field
            label="Password"
            error={errors.password}
            errorTestID="user-password-error"
            hintTestID="password-hint"
            hint={editing ? 'Leave the password blank to keep the current one.' : undefined}>
            <Input
              testID="user-password-input"
              label="Password"
              value={values.password}
              onChangeText={(t) => set('password', t)}
              invalid={!!errors.password}
              placeholder={editing ? 'Unchanged' : undefined}
              secureTextEntry
              autoCapitalize="none"
              autoComplete="new-password"
              textContentType="newPassword"
            />
          </Field>
          <Field label="Access" error={errors.access} errorTestID="user-access-error" hint="Admins can add, change and delete users. Viewers can only look.">
            <ChoiceGroup
              type="radio"
              horizontal
              testID="user-access-select"
              optionTestID="user-access"
              options={ACCESS_LEVELS}
              value={[values.access]}
              onChange={([v]) => set('access', v)}
            />
          </Field>
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.label, { color: c.text }]}>Two-step verification</Text>
              <Text style={{ color: c.muted, fontSize: 13 }}>A code is emailed after the password.</Text>
            </View>
            <Switch
              testID="user-two-factor-checkbox"
              accessibilityLabel="Two-step verification"
              value={values.twoFactor}
              onValueChange={(v) => set('twoFactor', v)}
            />
          </View>
        </Section>

        <Section title="Profile">
          <Field label="Picture" error={null} errorTestID="user-avatar-error">
            <AvatarField
              value={values.avatar}
              name={values.name}
              error={errors.avatar}
              onError={(message) => setErrors((prev) => ({ ...prev, avatar: message ?? undefined }))}
              onChange={(avatar) => {
                set('avatar', avatar);
                setAvatarChanged(true);
              }}
            />
          </Field>
          <Field label="Role" error={errors.role} errorTestID="user-role-error">
            <PickerButton
              testID="user-role-select"
              valueTestID="user-role-value"
              accessibilityLabel="Role"
              value={values.role ? labelOf(reference.roles, values.role) : null}
              placeholder="Choose a role"
              invalid={!!errors.role}
              onPress={() => setSheet('role')}
            />
          </Field>
          <Field label="Country" error={errors.country} errorTestID="user-country-error">
            <PickerButton
              testID="country-combobox"
              valueTestID="user-country-value"
              accessibilityLabel="Country"
              value={values.country ? (countryName ?? reference.countryName(values.country)) : null}
              placeholder="Choose a country"
              invalid={!!errors.country}
              onPress={() => setSheet('country')}
            />
          </Field>
          <Field label="Date of birth" error={errors.dateOfBirth} errorTestID="user-dob-error" hint={`Between ${LIMITS.minAge} and ${LIMITS.maxAge} years old.`}>
            <DateField value={values.dateOfBirth} onChange={(v) => set('dateOfBirth', v)} invalid={!!errors.dateOfBirth} />
          </Field>
          <Field
            label="Experience"
            error={errors.experience}
            errorTestID="user-experience-error"
            right={
              <Text testID="user-experience-value" style={{ color: c.text, fontWeight: '600' }}>
                {yearsText(values.experience)}
              </Text>
            }>
            <View style={styles.sliderRow}>
              <Button
                testID="user-experience-decrease"
                title="−"
                variant="secondary"
                size="sm"
                accessibilityLabel="Less experience"
                disabled={values.experience <= LIMITS.experienceMin}
                onPress={() => set('experience', Math.max(LIMITS.experienceMin, values.experience - 1))}
              />
              <Slider
                testID="user-experience-slider"
                accessibilityLabel="Experience in years"
                accessibilityValue={{ min: LIMITS.experienceMin, max: LIMITS.experienceMax, now: values.experience, text: yearsText(values.experience) }}
                style={styles.slider}
                minimumValue={LIMITS.experienceMin}
                maximumValue={LIMITS.experienceMax}
                step={1}
                value={values.experience}
                onValueChange={(v) => set('experience', Math.round(v))}
                minimumTrackTintColor={c.primary}
                maximumTrackTintColor={c.borderStrong}
                thumbTintColor={Platform.OS === 'android' ? c.primary : undefined}
              />
              <Button
                testID="user-experience-increase"
                title="+"
                variant="secondary"
                size="sm"
                accessibilityLabel="More experience"
                disabled={values.experience >= LIMITS.experienceMax}
                onPress={() => set('experience', Math.min(LIMITS.experienceMax, values.experience + 1))}
              />
            </View>
          </Field>
          <Field label="Status" error={errors.status} errorTestID="user-status-error">
            <ChoiceGroup
              type="radio"
              horizontal
              testID="user-status-group"
              optionTestID="user-status"
              options={reference.statuses}
              value={[values.status]}
              onChange={([v]) => set('status', v)}
              invalid={!!errors.status}
            />
          </Field>
          <Field label="Skills" error={errors.skills} errorTestID="user-skills-error">
            <ChoiceGroup
              type="checkbox"
              horizontal
              testID="user-skills-group"
              optionTestID="user-skill"
              options={reference.skills}
              value={values.skills}
              onChange={(v) => set('skills', v)}
              invalid={!!errors.skills}
            />
          </Field>
          <Field
            label="Bio"
            error={errors.bio}
            errorTestID="user-bio-error"
            right={
              <Text
                testID="user-bio-counter"
                style={{ fontSize: 13, color: values.bio.length > LIMITS.bioMaxLength ? c.danger : c.muted }}>
                {`${values.bio.length} / ${LIMITS.bioMaxLength}`}
              </Text>
            }>
            <Input
              testID="user-bio-input"
              label="Bio"
              value={values.bio}
              onChangeText={(t) => set('bio', t)}
              invalid={!!errors.bio}
              multiline
              textAlignVertical="top"
              style={styles.bio}
            />
          </Field>
        </Section>
      </ScrollView>

      <View style={[styles.footer, { backgroundColor: c.surface, borderColor: c.border, paddingBottom: insets.bottom + space.md }]}>
        <Button testID="user-dialog-cancel" title="Cancel" variant="secondary" disabled={saving} onPress={() => goBack(editing ? { pathname: '/users/[id]', params: { id: String(user.id) } } : '/')} style={{ flex: 1 }} />
        <Button
          testID="user-dialog-save"
          title={saving ? 'Saving…' : editing ? 'Save changes' : 'Add user'}
          busy={saving}
          disabled={saveBlocked}
          onPress={save}
          style={{ flex: 2 }}
        />
      </View>

      <SelectSheet
        testID="user-role-select"
        title="Role"
        visible={sheet === 'role'}
        options={roleOptions}
        value={values.role ?? ''}
        onSelect={(v) => set('role', v || null)}
        onClose={() => setSheet(null)}
      />
      <CountryPicker
        visible={sheet === 'country'}
        serverUrl={settings.serverUrl}
        value={values.country}
        onSelect={(country) => {
          set('country', country?.code ?? null);
          setCountryName(country?.name ?? null);
          setSheet(null);
        }}
        onClose={() => setSheet(null)}
      />
    </KeyboardAvoidingView>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const c = useColors();
  return (
    <View style={[styles.section, { backgroundColor: c.surface, borderColor: c.border }]}>
      <Text style={[styles.sectionTitle, { color: c.muted }]}>{title}</Text>
      {children}
    </View>
  );
}

function Input({
  label,
  invalid,
  style,
  ...rest
}: ComponentProps<typeof TextInput> & { label: string; invalid?: boolean }) {
  const c = useColors();
  return (
    <TextInput
      accessibilityLabel={label}
      placeholderTextColor={c.muted}
      autoCorrect={false}
      style={[styles.input, { color: c.text, backgroundColor: c.surface, borderColor: invalid ? c.danger : c.borderStrong }, style]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xl * 2, maxWidth: 640, width: '100%', alignSelf: 'center' },
  title: { fontSize: 24, fontWeight: '700' },
  section: { borderWidth: 1, borderRadius: radius.lg, padding: space.lg, gap: space.lg },
  sectionTitle: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  label: { fontSize: 14, fontWeight: '600' },
  input: { minHeight: 44, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space.md, fontSize: 16 },
  bio: { minHeight: 110, paddingTop: space.md },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  sliderRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  slider: { flex: 1, height: 40 },
  footer: { flexDirection: 'row', gap: space.sm, paddingHorizontal: space.lg, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth },
});

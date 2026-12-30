import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { useLayoutEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ApiError, deleteUser } from '@/api/client';
import type { User } from '@/api/types';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { StateView } from '@/components/state-view';
import { useToast } from '@/components/toast';
import { Badge, Button } from '@/components/ui';
import { Avatar } from '@/components/user-row';
import { labelOf, useReferenceData } from '@/lib/reference-data';
import { goBack, push } from '@/lib/navigation';
import type { AppParamList } from '@/navigation/types';
import { useUser } from '@/lib/use-user';
import { emitUserEvent } from '@/lib/user-events';
import { ACCESS_LEVELS, describeDate, isProtected, yearsText } from '@/lib/user-options';
import { useSession } from '@/session';
import { radius, space, useColors } from '@/theme';

const STATUS_TONE = { active: 'success', invited: 'warning', suspended: 'danger' } as const;

export default function UserDetailScreen() {
  const c = useColors();
  const navigation = useNavigation();
  const rawId = useRoute<RouteProp<AppParamList, 'User'>>().params.id;
  const { state, retry } = useUser(rawId);

  // The header shows the user's name once it has loaded
  const title = state.kind === 'loaded' ? state.user.name : 'User';
  useLayoutEffect(() => {
    navigation.setOptions({ title });
  }, [navigation, title]);

  return (
    <View style={[styles.screen, { backgroundColor: c.bg }]}>
      {state.kind === 'loading' ? (
        <View testID="detail-loading" style={styles.center}>
          <ActivityIndicator />
        </View>
      ) : state.kind === 'loaded' ? (
        <Detail user={state.user} />
      ) : (
        <View style={styles.content}>
          <StateView
            testID="detail-state"
            title={state.kind === 'notFound' ? 'User not found' : "Couldn't load this user"}
            text={state.message}
            actionLabel={state.kind === 'notFound' ? 'Back to users' : 'Try again'}
            onAction={state.kind === 'notFound' ? () => goBack() : retry}
          />
        </View>
      )}
    </View>
  );
}

function Detail({ user }: { user: User }) {
  const c = useColors();
  const toast = useToast();
  const reference = useReferenceData();
  const { settings, session, me, signOut, handleAuthError } = useSession();
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const canEdit = me?.access === 'admin';
  const locked = isProtected(user.id);

  async function remove() {
    if (!session) return;
    setDeleting(true);
    try {
      await deleteUser(settings.serverUrl, session.apiKey, user.id);
      emitUserEvent({ type: 'deleted', id: user.id });
      setConfirming(false);
      if (me && user.id === me.id) {
        // That was your own account: the session went with it
        signOut('You deleted your own account.');
        return;
      }
      toast(`Deleted ${user.name}`);
      goBack();
    } catch (error) {
      setConfirming(false);
      if (handleAuthError(error)) return;
      toast(error instanceof ApiError ? error.message : 'Something went wrong. Try again.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <ScrollView testID="user-detail" contentContainerStyle={styles.content}>
        <View style={[styles.card, styles.headerCard, { backgroundColor: c.surface, borderColor: c.border }]}>
          <View testID="detail-avatar">
            <Avatar user={user} size={72} />
          </View>
          <Text testID="detail-name" accessibilityRole="header" style={[styles.name, { color: c.text }]}>
            {user.name}
          </Text>
          <Text testID="detail-email" style={{ color: c.muted, fontSize: 15 }}>
            {user.email}
          </Text>
          <View style={styles.badges}>
            <Badge testID="detail-status" label={labelOf(reference.statuses, user.status)} tone={STATUS_TONE[user.status] ?? 'neutral'} />
            {locked ? <Badge testID="detail-protected-badge" label="Protected: can't be edited or deleted" /> : null}
          </View>
          {canEdit && !locked ? (
            <View style={styles.actions}>
              <Button
                testID="detail-edit-button"
                title="Edit"
                variant="secondary"
                style={{ flex: 1 }}
                onPress={() => push({ name: 'EditUser', params: { id: String(user.id) } })}
              />
              <Button testID="detail-delete-button" title="Delete" variant="danger" style={{ flex: 1 }} busy={deleting} onPress={() => setConfirming(true)} />
            </View>
          ) : null}
        </View>

        <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
          <Row label="ID" value={String(user.id)} testID="detail-id" />
          <Row label="Username" value={user.username} testID="detail-username" />
          <Row label="Access" value={labelOf(ACCESS_LEVELS, user.access)} testID="detail-access" />
          <Row label="Two-step verification" value={user.twoFactor ? 'On' : 'Off'} testID="detail-two-factor" />
          <Row label="Role" value={user.role ? labelOf(reference.roles, user.role) : null} testID="detail-role" />
          <Row label="Country" value={user.country ? reference.countryName(user.country) : null} testID="detail-country" />
          <Row label="Date of birth" value={describeDate(user.dateOfBirth)} testID="detail-dob" />
          <Row label="Experience" value={yearsText(user.experience ?? 0)} testID="detail-experience" />
          <View style={styles.row}>
            <Text style={[styles.rowLabel, { color: c.muted }]}>Skills</Text>
            <View testID="detail-skills" style={styles.skills}>
              {user.skills.length ? (
                user.skills.map((skill) => <Badge key={skill} testID="detail-skill" label={labelOf(reference.skills, skill)} />)
              ) : (
                <Text style={[styles.rowValue, { color: c.muted }]}>—</Text>
              )}
            </View>
          </View>
          <Row label="Bio" value={user.bio || null} testID="detail-bio" last />
        </View>
      </ScrollView>

      <ConfirmDialog
        visible={confirming}
        title={`Delete ${user.name}?`}
        message={`${user.name} (${user.username}) will no longer be able to sign in. This can't be undone.`}
        confirmLabel="Delete user"
        busy={deleting}
        onConfirm={remove}
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}

/** Empty values show a dash, as on the web detail page */
function Row({ label, value, testID, last = false }: { label: string; value: string | null; testID: string; last?: boolean }) {
  const c = useColors();
  return (
    <View style={[styles.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: c.border }]}>
      <Text style={[styles.rowLabel, { color: c.muted }]}>{label}</Text>
      <Text testID={testID} style={[styles.rowValue, { color: value ? c.text : c.muted }]}>
        {value ?? '—'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: space.lg, gap: space.lg, maxWidth: 640, width: '100%', alignSelf: 'center' },
  card: { borderWidth: 1, borderRadius: radius.lg, padding: space.lg },
  headerCard: { alignItems: 'center', gap: space.sm },
  name: { fontSize: 22, fontWeight: '700', textAlign: 'center' },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, justifyContent: 'center' },
  actions: { flexDirection: 'row', gap: space.sm, alignSelf: 'stretch', marginTop: space.sm },
  row: { flexDirection: 'row', gap: space.md, paddingVertical: space.md, alignItems: 'flex-start' },
  rowLabel: { width: 120, fontSize: 14 },
  rowValue: { flex: 1, fontSize: 15 },
  skills: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
});

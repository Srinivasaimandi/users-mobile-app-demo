import { Image } from 'expo-image';
import { memo } from 'react';
import { Pressable, StyleSheet, Text, useColorScheme, View } from 'react-native';

import type { User } from '@/api/types';
import { Checkbox } from '@/components/checkbox';
import { Badge } from '@/components/ui';
import { labelOf, type ReferenceData } from '@/lib/reference-data';
import { isProtected } from '@/lib/user-options';
import { radius, space, useColors } from '@/theme';

const STATUS_TONE = { active: 'success', invited: 'warning', suspended: 'danger' } as const;

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : (parts[0] ?? '?').slice(0, 2);
  return letters.toUpperCase();
}

// A steady colour per user, so the same person always looks the same.
// Someone not saved yet (id -1) gets one from their name.
function hueOf(id: number, name: string) {
  if (id >= 0) return (id * 47) % 360;
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) % 360;
  return hash;
}

export function Avatar({ user, size = 44 }: { user: Pick<User, 'id' | 'name' | 'avatar'>; size?: number }) {
  const dark = useColorScheme() === 'dark';
  if (user.avatar) {
    return (
      <Image
        testID="user-avatar"
        source={{ uri: user.avatar }}
        accessibilityLabel={`${user.name}'s picture`}
        style={{ width: size, height: size, borderRadius: size / 2 }}
      />
    );
  }
  const hue = hueOf(user.id, user.name);
  return (
    <View
      testID="user-avatar"
      style={[
        styles.initials,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: `hsl(${hue}, 60%, ${dark ? 22 : 93}%)` },
      ]}>
      <Text style={{ color: `hsl(${hue}, 60%, ${dark ? 75 : 34}%)`, fontWeight: '700', fontSize: size * 0.36 }}>{initials(user.name)}</Text>
    </View>
  );
}

interface UserRowProps {
  user: User;
  reference: ReferenceData;
  /** Opens the user, or in selection mode ticks or unticks them */
  onPress: (user: User) => void;
  /** Starts selecting with this user (admins) */
  onLongPress?: (user: User) => void;
  /** In selection mode: whether this user is ticked */
  selected?: boolean;
  selecting?: boolean;
}

function UserRowBase({ user, reference, onPress, onLongPress, selected = false, selecting = false }: UserRowProps) {
  const c = useColors();
  const locked = isProtected(user.id);
  const role = user.role ? labelOf(reference.roles, user.role) : 'No role';
  const country = user.country ? reference.countryName(user.country) : null;
  const details = [role, country, `${user.experience} yr${user.experience === 1 ? '' : 's'}`].filter(Boolean).join(' · ');

  return (
    <Pressable
      testID={`user-row-${user.id}`}
      // Not one accessibility element: on iOS that would hide the ids inside the row from tests.
      // Screen readers read the parts, and tapping any of them opens the user.
      accessible={false}
      onPress={() => onPress(user)}
      onLongPress={onLongPress ? () => onLongPress(user) : undefined}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: selected ? c.infoBg : pressed ? c.subtle : c.surface, borderColor: selected ? c.primary : c.border },
      ]}>
      {selecting ? (
        <Checkbox
          testID="row-checkbox"
          checked={selected}
          disabled={locked}
          accessibilityLabel={locked ? `${user.name} can't be selected` : `Select ${user.name}`}
          accessibilityHint={locked ? "Protected users can't be deleted" : undefined}
          onPress={() => onPress(user)}
        />
      ) : null}
      <Avatar user={user} />
      <View style={styles.body}>
        <View style={styles.titleLine}>
          <Text testID="user-name" numberOfLines={1} style={[styles.name, { color: c.text }]}>
            {user.name}
          </Text>
          {locked ? <Badge testID="protected-badge" label="Protected" /> : null}
        </View>
        <Text testID="user-email" numberOfLines={1} style={[styles.email, { color: c.muted }]}>
          {user.email}
        </Text>
        <Text testID="user-username" numberOfLines={1} style={[styles.meta, { color: c.muted }]}>
          @{user.username}
        </Text>
        <Text testID="user-role" numberOfLines={1} style={[styles.meta, { color: c.muted }]}>
          {details}
        </Text>
      </View>
      <View style={styles.side}>
        <Badge testID="user-status" label={labelOf(reference.statuses, user.status)} tone={STATUS_TONE[user.status] ?? 'neutral'} />
        {user.access === 'admin' ? <Badge testID="user-access" label="Admin" tone="info" /> : null}
      </View>
      {selecting ? null : <Text style={{ color: c.muted, fontSize: 18 }}>›</Text>}
    </Pressable>
  );
}

export const UserRow = memo(UserRowBase);

/** A grey placeholder row, like the web table's loading rows */
export function SkeletonRow() {
  const c = useColors();
  return (
    <View testID="loading-row" style={[styles.row, { backgroundColor: c.surface, borderColor: c.border }]}>
      <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.skeleton }} />
      <View style={[styles.body, { gap: 8 }]}>
        <View style={{ width: '55%', height: 14, borderRadius: 4, backgroundColor: c.skeleton }} />
        <View style={{ width: '75%', height: 12, borderRadius: 4, backgroundColor: c.skeleton }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderWidth: 1,
    borderRadius: radius.lg,
  },
  initials: { alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, minWidth: 0, gap: 2 },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  name: { fontSize: 16, fontWeight: '600', flexShrink: 1 },
  email: { fontSize: 14 },
  meta: { fontSize: 13 },
  side: { alignItems: 'flex-end', gap: 4 },
});

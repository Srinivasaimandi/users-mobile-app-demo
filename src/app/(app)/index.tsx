import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import type { Option } from '@/api/types';
import { SelectSheet } from '@/components/select-sheet';
import { Badge, Banner, Button } from '@/components/ui';
import { SkeletonRow, UserRow } from '@/components/user-row';
import { labelOf, useReferenceData } from '@/lib/reference-data';
import { useUsersList, type Filters } from '@/lib/use-users-list';
import { useSession } from '@/session';
import { radius, space, useColors } from '@/theme';

// GET /api/users sort values; "-" in front sorts descending. "" keeps id order, like the web table.
const SORTS: Option[] = [
  { value: '', label: 'Default order' },
  { value: 'name', label: 'Name A–Z' },
  { value: '-name', label: 'Name Z–A' },
  { value: 'username', label: 'Username A–Z' },
  { value: 'role', label: 'Role' },
  { value: 'status', label: 'Status' },
  { value: '-experience', label: 'Most experience' },
  { value: 'experience', label: 'Least experience' },
  { value: '-id', label: 'Newest first' },
];

const SEARCH_DELAY_MS = 300;

type Sheet = 'role' | 'status' | 'sort' | null;

export default function UsersScreen() {
  const c = useColors();
  const { me, session, settings } = useSession();
  const reference = useReferenceData(settings.serverUrl);

  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState('');
  const [sheet, setSheet] = useState<Sheet>(null);

  // Search once typing stops, not on every key
  useEffect(() => {
    const timer = setTimeout(() => setQ(search.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [search]);

  const filters = useMemo<Filters>(() => ({ q, role, status, sort }), [q, role, status, sort]);
  const list = useUsersList(filters);
  const filtered = Boolean(q || role || status);

  const roleOptions: Option[] = [{ value: '', label: 'All roles' }, ...reference.roles, { value: 'none', label: 'No role' }];
  const statusOptions: Option[] = [{ value: '', label: 'All statuses' }, ...reference.statuses];

  function clearFilters() {
    setSearch('');
    setQ('');
    setRole('');
    setStatus('');
  }

  const header = (
    <View style={styles.headerArea}>
      <View testID="current-user" style={[styles.userStrip, { backgroundColor: c.surface, borderColor: c.border }]}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text testID="current-user-name" numberOfLines={1} style={[styles.userName, { color: c.text }]}>
            {me?.name ?? 'Signed in'}
          </Text>
          <Text testID="workspace-info" numberOfLines={1} style={{ color: c.muted, fontSize: 13 }}>
            Workspace <Text testID="workspace-id">{session?.workspace}</Text>
          </Text>
        </View>
        {me ? (
          <Badge
            testID="current-user-access"
            label={me.access === 'admin' ? 'Admin' : 'Viewer · read only'}
            tone={me.access === 'admin' ? 'info' : 'neutral'}
          />
        ) : null}
      </View>

      <View style={[styles.search, { backgroundColor: c.surface, borderColor: c.borderStrong }]}>
        <Text style={{ color: c.muted, fontSize: 16 }}>⌕</Text>
        <TextInput
          testID="search-input"
          accessibilityLabel="Search by name, email or username"
          placeholder="Search users"
          placeholderTextColor={c.muted}
          value={search}
          onChangeText={setSearch}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          clearButtonMode="never"
          style={[styles.searchInput, { color: c.text }]}
        />
        {search ? (
          <Pressable testID="search-clear" accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={8} onPress={() => setSearch('')}>
            <Text style={{ color: c.muted, fontSize: 16 }}>✕</Text>
          </Pressable>
        ) : null}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
        <Chip testID="role-filter" label={role ? labelOf(roleOptions, role) : 'Role'} active={Boolean(role)} onPress={() => setSheet('role')} />
        <Chip testID="status-filter" label={status ? labelOf(statusOptions, status) : 'Status'} active={Boolean(status)} onPress={() => setSheet('status')} />
        <Chip testID="sort-select" label={sort ? `Sort: ${labelOf(SORTS, sort)}` : 'Sort'} active={Boolean(sort)} onPress={() => setSheet('sort')} />
        {filtered ? <Chip testID="clear-filters" label="Clear" onPress={clearFilters} /> : null}
      </ScrollView>

      {list.refreshError ? (
        <Banner tone="error" testID="refresh-error">
          {`Couldn't refresh. ${list.refreshError}`}
        </Banner>
      ) : null}

      {list.phase !== 'initial' && !list.error ? (
        <Text testID="list-summary" style={{ color: c.muted, fontSize: 13 }}>
          {list.total === 0
            ? 'No users'
            : `Showing ${list.users.length} of ${list.total} user${list.total === 1 ? '' : 's'}`}
        </Text>
      ) : null}
    </View>
  );

  const empty =
    list.phase === 'initial' ? (
      <View testID="table-loading" style={styles.rows}>
        {Array.from({ length: 6 }, (_, i) => (
          <SkeletonRow key={i} />
        ))}
      </View>
    ) : list.error ? (
      <EmptyState title="Couldn't load users" text={list.error} actionLabel="Try again" onAction={list.retry} />
    ) : filtered ? (
      <EmptyState title="No users match" text="Try a different search or clear the filters." actionLabel="Clear filters" onAction={clearFilters} />
    ) : (
      <EmptyState title="No users yet" text="This workspace has no users." />
    );

  const footer =
    list.users.length === 0 ? undefined : list.phase === 'more' ? (
      <View testID="scroll-loading" style={styles.footer}>
        <ActivityIndicator />
        <Text style={{ color: c.muted }}>Loading more users…</Text>
      </View>
    ) : list.moreError ? (
      <View testID="scroll-error" style={styles.footer}>
        <Text testID="scroll-error-text" style={{ color: c.danger, textAlign: 'center' }}>
          {list.moreError}
        </Text>
        <Button testID="scroll-retry" title="Try again" variant="secondary" size="sm" onPress={list.retryMore} />
      </View>
    ) : !list.hasMore ? (
      <Text testID="scroll-end" style={[styles.footer, { color: c.muted }]}>
        {`That's everyone: ${list.total} user${list.total === 1 ? '' : 's'}.`}
      </Text>
    ) : undefined;

  return (
    <View style={[styles.screen, { backgroundColor: c.bg }]}>
      <FlatList
        testID="users-list"
        data={list.users}
        keyExtractor={(user) => String(user.id)}
        renderItem={({ item }) => <UserRow user={item} reference={reference} />}
        ItemSeparatorComponent={() => <View style={{ height: space.sm }} />}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        ListFooterComponent={footer}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onEndReached={list.loadMore}
        onEndReachedThreshold={0.5}
        refreshControl={<RefreshControl testID="pull-to-refresh" refreshing={list.phase === 'refreshing'} onRefresh={list.refresh} />}
      />

      <SelectSheet
        testID="role-filter"
        title="Filter by role"
        visible={sheet === 'role'}
        options={roleOptions}
        value={role}
        onSelect={setRole}
        onClose={() => setSheet(null)}
      />
      <SelectSheet
        testID="status-filter"
        title="Filter by status"
        visible={sheet === 'status'}
        options={statusOptions}
        value={status}
        onSelect={setStatus}
        onClose={() => setSheet(null)}
      />
      <SelectSheet
        testID="sort-select"
        title="Sort by"
        visible={sheet === 'sort'}
        options={SORTS}
        value={sort}
        onSelect={setSort}
        onClose={() => setSheet(null)}
      />
    </View>
  );
}

function Chip({ label, active = false, onPress, testID }: { label: string; active?: boolean; onPress: () => void; testID: string }) {
  const c = useColors();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        { borderColor: active ? c.primary : c.borderStrong, backgroundColor: active ? c.primary : c.surface },
        pressed && { opacity: 0.8 },
      ]}>
      <Text style={[styles.chipText, { color: active ? c.onPrimary : c.text }]}>{label}</Text>
      {testID !== 'clear-filters' ? <Text style={{ color: active ? c.onPrimary : c.muted, fontSize: 11 }}>▾</Text> : null}
    </Pressable>
  );
}

function EmptyState({ title, text, actionLabel, onAction }: { title: string; text: string; actionLabel?: string; onAction?: () => void }) {
  const c = useColors();
  return (
    <View testID="table-state" style={[styles.state, { borderColor: c.border, backgroundColor: c.surface }]}>
      <Text testID="table-state-title" style={[styles.stateTitle, { color: c.text }]}>
        {title}
      </Text>
      <Text testID="table-state-text" style={{ color: c.muted, textAlign: 'center' }}>
        {text}
      </Text>
      {actionLabel && onAction ? <Button testID="table-state-action" title={actionLabel} variant="secondary" size="sm" onPress={onAction} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: space.lg, paddingBottom: space.xl * 2, maxWidth: 720, width: '100%', alignSelf: 'center' },
  headerArea: { gap: space.md, marginBottom: space.md },
  userStrip: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderWidth: 1, borderRadius: radius.lg },
  userName: { fontSize: 16, fontWeight: '600' },
  search: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space.md },
  searchInput: { flex: 1, minHeight: 44, fontSize: 16 },
  chips: { gap: space.sm },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 34, paddingHorizontal: space.md, borderWidth: 1, borderRadius: radius.pill },
  chipText: { fontSize: 14, fontWeight: '600' },
  rows: { gap: space.sm },
  footer: { alignItems: 'center', gap: space.sm, paddingVertical: space.lg, textAlign: 'center' },
  state: { alignItems: 'center', gap: space.sm, padding: space.xl, borderWidth: 1, borderRadius: radius.lg },
  stateTitle: { fontSize: 17, fontWeight: '700' },
});

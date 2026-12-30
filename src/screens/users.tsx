import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { ApiError, bulkDeleteUsers, exportUsersCsv, resetData } from '@/api/client';
import type { Option, User } from '@/api/types';
import { Checkbox } from '@/components/checkbox';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { SelectSheet } from '@/components/select-sheet';
import { StateView } from '@/components/state-view';
import { Badge, Banner, Button } from '@/components/ui';
import { useToast } from '@/components/toast';
import { SkeletonRow, UserRow } from '@/components/user-row';
import { withoutHiddenUsers } from '@/lib/csv';
import { saveCsv } from '@/lib/csv-files';
import { labelOf, useReferenceData } from '@/lib/reference-data';
import { useUsersList, type Filters } from '@/lib/use-users-list';
import { push } from '@/lib/navigation';
import { emitUserEvent } from '@/lib/user-events';
import { isProtected } from '@/lib/user-options';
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

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;
const messageOf = (error: unknown) =>
  error instanceof ApiError ? error.message : error instanceof Error && error.message ? error.message : 'Something went wrong. Try again.';

export default function UsersScreen() {
  const c = useColors();
  const { me, session, settings, signOut, refreshMe, handleAuthError } = useSession();
  const reference = useReferenceData();
  const toast = useToast();
  const canEdit = me?.access === 'admin';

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

  // ---------- Selection (admins only, like the web table's checkboxes) ----------

  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState<ReadonlySet<number>>(() => new Set());
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [exporting, setExporting] = useState<'all' | 'selected' | null>(null);

  // Someone made a viewer mid-session loses selection with their admin buttons
  const selecting = selectMode && canEdit;
  // Only users still in the list count: deleted elsewhere, or filtered out, they drop away
  const selectedUsers = list.users.filter((user) => selected.has(user.id));
  const selectable = list.users.filter((user) => !isProtected(user.id));
  const allChecked: boolean | 'mixed' =
    selectedUsers.length === 0 ? false : selectedUsers.length === selectable.length ? true : 'mixed';

  function endSelection() {
    setSelectMode(false);
    setSelected(new Set());
  }

  function toggle(user: User) {
    if (isProtected(user.id)) {
      toast("Protected users can't be deleted", 'error');
      return;
    }
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(user.id)) next.delete(user.id);
      else next.add(user.id);
      return next;
    });
  }

  function toggleAll() {
    setSelected(allChecked === true ? new Set() : new Set(selectable.map((user) => user.id)));
  }

  function onRowPress(user: User) {
    if (selecting) toggle(user);
    else push({ name: 'User', params: { id: String(user.id) } });
  }

  // A long press starts selecting with that user, like Mail or Files
  function onRowLongPress(user: User) {
    if (selecting) return;
    setSelectMode(true);
    setSelected(isProtected(user.id) ? new Set() : new Set([user.id]));
  }

  // ---------- Bulk delete ----------

  const deleteNames = selectedUsers.slice(0, 3).map((user) => user.name).join(', ');
  const deleteMore = selectedUsers.length > 3 ? ` and ${plural(selectedUsers.length - 3, 'other')}` : '';

  async function deleteSelected() {
    if (!session || selectedUsers.length === 0) return;
    setDeleting(true);
    try {
      const result = await bulkDeleteUsers(settings.serverUrl, session.apiKey, selectedUsers.map((user) => user.id));
      setConfirming(false);
      endSelection();
      result.deleted.forEach((id) => emitUserEvent({ type: 'deleted', id }));
      if (me && result.deleted.includes(me.id)) {
        // Your own account was one of them: the session went with it
        signOut('You deleted your own account.');
        return;
      }
      toast(`Deleted ${plural(result.count, 'user')}`);
    } catch (error) {
      setConfirming(false);
      if (handleAuthError(error)) return;
      toast(messageOf(error), 'error');
      // Someone else deleted one of them: show the list as it is now
      if (error instanceof ApiError && error.status === 404) list.refresh();
    } finally {
      setDeleting(false);
    }
  }

  // ---------- Reset data ----------

  const [confirmingReset, setConfirmingReset] = useState(false);
  const [resetting, setResetting] = useState(false);

  // Like the web app: back to the sample users, with no selection or filters left over
  async function resetAll() {
    if (!session) return;
    setResetting(true);
    try {
      await resetData(settings.serverUrl, session.apiKey);
      setConfirmingReset(false);
      endSelection();
      clearFilters();
      list.retry();
      // Your own name or access may have been changed back too
      refreshMe();
      toast('Data reset to the sample users');
    } catch (error) {
      setConfirmingReset(false);
      if (handleAuthError(error)) return;
      toast(messageOf(error), 'error');
    } finally {
      setResetting(false);
    }
  }

  // ---------- Export ----------

  // Everyone matching the search and filters (not only the users loaded so far), or the selected users; in the list's order
  async function exportUsers(which: 'all' | 'selected') {
    if (!session || exporting) return;
    setExporting(which);
    try {
      const query = which === 'selected' ? { ids: selectedUsers.map((user) => user.id), sort } : { q, role, status, sort };
      const result = await exportUsersCsv(settings.serverUrl, session.apiKey, query);
      const { csv, removed } = withoutHiddenUsers(result.csv);
      const count = Math.max(0, result.count - removed);
      await saveCsv('users.csv', csv, 'Export users');
      toast(`Exported ${plural(count, 'user')}`);
    } catch (error) {
      if (handleAuthError(error)) return;
      toast(messageOf(error), 'error');
    } finally {
      setExporting(null);
    }
  }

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

      {selecting ? (
        <View testID="selection-actions" style={styles.actions}>
          <Checkbox
            testID="select-all-checkbox"
            checked={allChecked}
            disabled={selectable.length === 0}
            label={`Select all (${selectable.length})`}
            accessibilityLabel="Select all users shown"
            accessibilityHint="Users further down are selected once they have loaded"
            onPress={toggleAll}
          />
          <View style={{ flex: 1 }} />
          <Button testID="select-button" title="Done" variant="secondary" size="sm" onPress={endSelection} />
        </View>
      ) : (
        <View testID="list-actions" style={styles.actions}>
          <Button
            testID="export-button"
            title="Export"
            variant="secondary"
            size="sm"
            busy={exporting === 'all'}
            disabled={list.total === 0 || exporting !== null}
            accessibilityHint="Saves the users matching your search as a CSV file"
            onPress={() => exportUsers('all')}
          />
          {canEdit ? (
            <>
              <Button testID="import-button" title="Import" variant="secondary" size="sm" onPress={() => push({ name: 'ImportUsers' })} />
              <Button
                testID="select-button"
                title="Select"
                variant="secondary"
                size="sm"
                disabled={list.users.length === 0}
                onPress={() => setSelectMode(true)}
              />
              <View style={{ flex: 1 }} />
              <Button
                testID="reset-data-button"
                title="Reset"
                variant="ghost"
                size="sm"
                busy={resetting}
                accessibilityLabel="Reset data"
                accessibilityHint="Replaces every user with the original sample users"
                onPress={() => setConfirmingReset(true)}
              />
            </>
          ) : null}
        </View>
      )}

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
      <StateView testID="table-state" title="Couldn't load users" text={list.error} actionLabel="Try again" onAction={list.retry} />
    ) : filtered ? (
      <StateView testID="table-state" title="No users match" text="Try a different search or clear the filters." actionLabel="Clear filters" onAction={clearFilters} />
    ) : (
      <StateView testID="table-state" title="No users yet" text="This workspace has no users." />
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
      {selecting && selectedUsers.length > 0 ? (
        <View testID="bulk-bar" style={[styles.bulkBar, { backgroundColor: c.surface, borderColor: c.border }]}>
          <Pressable
            testID="clear-selection"
            accessibilityRole="button"
            accessibilityLabel="Clear selection"
            hitSlop={8}
            onPress={() => setSelected(new Set())}
            style={styles.clearSelection}>
            <Text style={{ color: c.muted, fontSize: 16 }}>✕</Text>
          </Pressable>
          <Text testID="selected-count" accessibilityLiveRegion="polite" style={[styles.selectedCount, { color: c.text }]}>
            {`${selectedUsers.length} selected`}
          </Text>
          <Button
            testID="bulk-export-button"
            title="Export"
            variant="secondary"
            size="sm"
            busy={exporting === 'selected'}
            disabled={exporting !== null}
            onPress={() => exportUsers('selected')}
          />
          <Button testID="bulk-delete-button" title="Delete" variant="danger" size="sm" busy={deleting} onPress={() => setConfirming(true)} />
        </View>
      ) : null}
      <FlatList
        testID="users-list"
        data={list.users}
        extraData={selecting ? selected : null}
        keyExtractor={(user) => String(user.id)}
        renderItem={({ item }) => (
          <UserRow
            user={item}
            reference={reference}
            onPress={onRowPress}
            onLongPress={canEdit ? onRowLongPress : undefined}
            selecting={selecting}
            selected={selecting && selected.has(item.id)}
          />
        )}
        ItemSeparatorComponent={Separator}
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

      <ConfirmDialog
        visible={confirming}
        title={`Delete ${plural(selectedUsers.length, 'user')}?`}
        message={`${deleteNames}${deleteMore} will no longer be able to sign in. This can't be undone.`}
        confirmLabel={`Delete ${plural(selectedUsers.length, 'user')}`}
        busy={deleting}
        onConfirm={deleteSelected}
        onCancel={() => setConfirming(false)}
      />
      <ConfirmDialog
        visible={confirmingReset}
        title="Reset all data?"
        message="This replaces every user with the original sample users. Any changes you've made will be lost."
        confirmLabel="Reset data"
        busy={resetting}
        onConfirm={resetAll}
        onCancel={() => setConfirmingReset(false)}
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

function Separator() {
  return <View style={{ height: space.sm }} />;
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
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  bulkBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  clearSelection: { width: 28, alignItems: 'center' },
  selectedCount: { flex: 1, fontSize: 15, fontWeight: '600' },
  footer: { alignItems: 'center', gap: space.sm, paddingVertical: space.lg, textAlign: 'center' },
});

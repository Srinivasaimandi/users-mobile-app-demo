import { useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApiError, getSampleCsv, importUsersCsv, type RowError } from '@/api/client';
import { StateView } from '@/components/state-view';
import { useToast } from '@/components/toast';
import { Button } from '@/components/ui';
import { pickCsv, saveCsv, type PickedCsv } from '@/lib/csv-files';
import { goBack } from '@/lib/navigation';
import { emitUserEvent } from '@/lib/user-events';
import { useSession } from '@/session';
import { radius, space, useColors } from '@/theme';

// Same limits as the web app's import dialog and the server
const MAX_IMPORT_BYTES = 1024 * 1024;
const CSV_TYPES = ['text/csv', 'application/vnd.ms-excel', 'text/comma-separated-values', 'application/csv'];
const HINT = 'Up to 500 users, 1 MB';
const SAMPLE_NAME = 'users-sample.csv';

interface ImportError {
  message: string;
  rows: RowError[];
}

const messageOf = (error: unknown) =>
  error instanceof ApiError ? error.message : error instanceof Error && error.message ? error.message : 'Something went wrong. Try again.';

/** Size of the text in UTF-8, as the server counts it */
function byteLength(text: string) {
  let bytes = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    bytes += code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;
  }
  return bytes;
}

export default function ImportUsersScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { me, session, settings, handleAuthError } = useSession();
  const scrollRef = useRef<ScrollViewInstance>(null);

  const [file, setFile] = useState<PickedCsv | null>(null);
  const [error, setError] = useState<ImportError | null>(null);
  const [busy, setBusy] = useState<'pick' | 'sample' | 'download' | 'import' | null>(null);

  if (me && me.access !== 'admin') {
    return (
      <View style={[styles.screen, { backgroundColor: c.bg, padding: space.lg }]}>
        <StateView testID="detail-state" title="Viewers can't import users" text="Ask an admin to make this change." actionLabel="Go back" onAction={() => goBack()} />
      </View>
    );
  }

  function showError(message: string, rows: RowError[] = []) {
    setError({ message, rows });
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  }

  // Like the web dialog: a new choice clears the last one and its error, then is checked
  function choose(picked: PickedCsv | null) {
    setFile(null);
    setError(null);
    if (!picked) return;
    const isCsv = /\.csv$/i.test(picked.name) || CSV_TYPES.includes(picked.mimeType ?? '');
    if (!isCsv) return showError('Choose a .csv file.');
    if (picked.size !== undefined && picked.size > MAX_IMPORT_BYTES) return showError('Choose a file of 1 MB or less.');
    setFile(picked);
  }

  async function browse() {
    setBusy('pick');
    try {
      const picked = await pickCsv();
      // Closing the picker without choosing keeps what was there
      if (picked) choose(picked);
    } catch (e) {
      showError(messageOf(e));
    } finally {
      setBusy(null);
    }
  }

  // The server's sample file, chosen as if picked: handy where a file picker is hard to drive (tests)
  async function chooseSample() {
    setBusy('sample');
    try {
      const text = await getSampleCsv(settings.serverUrl);
      choose({ name: SAMPLE_NAME, size: byteLength(text), mimeType: 'text/csv', read: async () => text });
    } catch (e) {
      showError(messageOf(e));
    } finally {
      setBusy(null);
    }
  }

  async function downloadSample() {
    setBusy('download');
    try {
      await saveCsv(SAMPLE_NAME, await getSampleCsv(settings.serverUrl), 'Sample import file');
    } catch (e) {
      toast(messageOf(e), 'error');
    } finally {
      setBusy(null);
    }
  }

  async function submit() {
    if (!session || !file) return;
    setError(null);
    setBusy('import');
    try {
      const text = await file.read();
      // The picker doesn't always know the size: check it now
      if (byteLength(text) > MAX_IMPORT_BYTES) {
        setFile(null);
        showError('Choose a file of 1 MB or less.');
        return;
      }
      const result = await importUsersCsv(settings.serverUrl, session.apiKey, text);
      // New users could land anywhere in the list's order: it loads again
      if (result.users[0]) emitUserEvent({ type: 'created', user: result.users[0] });
      toast(`Imported ${result.imported} user${result.imported === 1 ? '' : 's'}`);
      goBack();
    } catch (e) {
      if (handleAuthError(e)) return;
      showError(messageOf(e), e instanceof ApiError ? e.rows : []);
    } finally {
      setBusy(null);
    }
  }

  const code = (text: string) => <Text style={[styles.code, { backgroundColor: c.subtle, color: c.text }]}>{text}</Text>;

  return (
    <View testID="import-dialog" style={[styles.screen, { backgroundColor: c.bg }]}>
      <ScrollView ref={scrollRef} testID="import-form" contentContainerStyle={styles.content}>
        <View style={{ gap: space.xs }}>
          <Text testID="import-title" accessibilityRole="header" style={[styles.title, { color: c.text }]}>
            Import users
          </Text>
          <Text style={{ color: c.muted, fontSize: 15, lineHeight: 21 }}>
            Add users from a CSV file. If any row has a problem, nothing is imported.
          </Text>
        </View>

        {error ? (
          <View testID="import-error" accessibilityRole="alert" style={[styles.error, { backgroundColor: c.dangerBg, borderColor: c.dangerBorder }]}>
            <Text testID="import-error-message" style={[styles.errorText, { color: c.danger, fontWeight: '600' }]}>
              {error.message}
            </Text>
            {error.rows.length ? (
              <View testID="import-error-rows" style={{ gap: space.xs }}>
                {error.rows.map((row, index) => (
                  <Text key={`${row.row}-${row.field ?? ''}-${index}`} testID="import-error-row" style={[styles.errorText, { color: c.danger }]}>
                    {`• Row ${row.row}: ${row.message}`}
                  </Text>
                ))}
              </View>
            ) : null}
          </View>
        ) : null}

        <View testID="import-dropzone" style={[styles.dropzone, { borderColor: file ? c.primary : c.borderStrong, backgroundColor: c.surface }]}>
          <Text style={{ fontSize: 28 }} accessibilityElementsHidden importantForAccessibility="no">
            📄
          </Text>
          <Text
            testID="import-file-name"
            numberOfLines={2}
            style={{ color: file ? c.text : c.muted, fontSize: 15, fontWeight: file ? '600' : '400', textAlign: 'center' }}>
            {file ? file.name : HINT}
          </Text>
          <Button
            testID="import-browse"
            title={file ? 'Choose another file' : 'Choose a CSV file'}
            variant="secondary"
            size="sm"
            busy={busy === 'pick'}
            disabled={busy !== null && busy !== 'pick'}
            onPress={browse}
          />
        </View>

        <View style={{ gap: space.sm }}>
          <Text style={{ color: c.muted, fontSize: 14, lineHeight: 22 }}>
            Columns: {code('name')}, {code('email')}, {code('username')}, {code('password')}, and optionally {code('role')}, {code('country')},{' '}
            {code('status')}, {code('skills')} (separated by {code(';')}), {code('dateOfBirth')}, {code('experience')}, {code('bio')}.
          </Text>
          <View style={styles.sampleLinks}>
            <Button
              testID="import-sample-link"
              title="Download a sample file"
              variant="ghost"
              size="sm"
              busy={busy === 'download'}
              disabled={busy !== null && busy !== 'download'}
              onPress={downloadSample}
            />
            <Button
              testID="import-use-sample"
              title="Use the sample file"
              variant="ghost"
              size="sm"
              busy={busy === 'sample'}
              disabled={busy !== null && busy !== 'sample'}
              onPress={chooseSample}
            />
          </View>
        </View>
      </ScrollView>

      <View style={[styles.footer, { backgroundColor: c.surface, borderColor: c.border, paddingBottom: insets.bottom + space.md }]}>
        <Button testID="import-cancel" title="Cancel" variant="secondary" disabled={busy === 'import'} onPress={() => goBack()} style={{ flex: 1 }} />
        <Button
          testID="import-submit"
          title="Import"
          busy={busy === 'import'}
          disabled={!file || (busy !== null && busy !== 'import')}
          onPress={submit}
          style={{ flex: 1 }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xl * 2, maxWidth: 640, width: '100%', alignSelf: 'center' },
  title: { fontSize: 24, fontWeight: '700' },
  error: { borderWidth: 1, borderRadius: radius.md, padding: space.md, gap: space.sm },
  errorText: { fontSize: 14, lineHeight: 20 },
  dropzone: { alignItems: 'center', gap: space.sm, borderWidth: 1.5, borderStyle: 'dashed', borderRadius: radius.lg, padding: space.xl },
  code: { fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }), fontSize: 13 },
  sampleLinks: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginLeft: -space.sm },
  footer: { flexDirection: 'row', gap: space.sm, paddingHorizontal: space.lg, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth },
});

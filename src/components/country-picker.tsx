import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getCountries } from '@/api/client';
import type { Country } from '@/api/types';
import { Button } from '@/components/ui';
import { radius, space, useColors } from '@/theme';

const SEARCH_DELAY_MS = 250;

interface CountryPickerProps {
  visible: boolean;
  serverUrl: string;
  value: string | null;
  onSelect: (country: Country | null) => void;
  onClose: () => void;
}

/**
 * A searchable list of countries. Like the web form's combobox, typing waits a
 * moment and then asks the server (GET /api/countries?q=), so a test has to
 * type, wait for the options, then pick one.
 */
export function CountryPicker({ visible, serverUrl, value, onSelect, onClose }: CountryPickerProps) {
  const c = useColors();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Country[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    let live = true;
    const timer = setTimeout(
      () => {
        getCountries(serverUrl, query.trim() || undefined)
          .then((list) => {
            if (!live) return;
            setResults(list);
            setError(null);
          })
          .catch(() => live && setError("Couldn't load countries. Try again."));
      },
      query ? SEARCH_DELAY_MS : 0,
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [visible, query, serverUrl]);

  function close() {
    setQuery('');
    setResults(null);
    onClose();
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
      <SafeAreaView testID="country-listbox" style={[styles.screen, { backgroundColor: c.bg }]} edges={['top', 'bottom']}>
        <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={[styles.header, { borderColor: c.border }]}>
            <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>
              Country
            </Text>
            <Button testID="country-close" title="Close" variant="secondary" size="sm" onPress={close} />
          </View>
          <View style={styles.searchWrap}>
            <TextInput
              testID="user-country-input"
              accessibilityLabel="Search countries"
              placeholder="Search by name or code"
              placeholderTextColor={c.muted}
              value={query}
              onChangeText={(text) => {
                setQuery(text);
                setResults(null);
              }}
              autoFocus
              autoCorrect={false}
              autoCapitalize="none"
              style={[styles.search, { color: c.text, backgroundColor: c.surface, borderColor: c.borderStrong }]}
            />
          </View>
          {error ? (
            <Text testID="country-error" style={[styles.status, { color: c.danger }]}>
              {error}
            </Text>
          ) : results === null ? (
            <View testID="country-loading" style={styles.status}>
              <ActivityIndicator />
            </View>
          ) : (
            <FlatList
              data={results}
              keyExtractor={(country) => country.code}
              keyboardShouldPersistTaps="handled"
              ListHeaderComponent={
                value && !query ? (
                  <Row label="No country" testID="country-option-none" onPress={() => onSelect(null)} selected={false} />
                ) : undefined
              }
              ListEmptyComponent={
                <Text testID="country-empty" style={[styles.status, { color: c.muted }]}>
                  No countries match “{query.trim()}”.
                </Text>
              }
              renderItem={({ item }) => (
                <Row
                  label={item.name}
                  detail={item.code}
                  testID={`country-option-${item.code}`}
                  selected={item.code === value}
                  onPress={() => {
                    onSelect(item);
                    setQuery('');
                    setResults(null);
                  }}
                />
              )}
            />
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

function Row({ label, detail, testID, selected, onPress }: { label: string; detail?: string; testID: string; selected: boolean; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.row, { borderColor: c.border }, pressed && { backgroundColor: c.subtle }]}>
      <Text style={[styles.rowText, { color: c.text }, selected && { fontWeight: '700' }]}>{label}</Text>
      <Text style={{ color: selected ? c.focus : c.muted, fontWeight: selected ? '700' : '400' }}>{selected ? '✓' : detail}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: space.lg, borderBottomWidth: StyleSheet.hairlineWidth },
  title: { fontSize: 20, fontWeight: '700' },
  searchWrap: { padding: space.lg, paddingBottom: space.sm },
  search: { minHeight: 44, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space.md, fontSize: 16 },
  status: { padding: space.xl, alignItems: 'center', textAlign: 'center' },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 48,
    paddingHorizontal: space.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  rowText: { fontSize: 16 },
});

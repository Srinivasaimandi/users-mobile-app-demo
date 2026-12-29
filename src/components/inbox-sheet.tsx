import { useState } from 'react';
import { ActivityIndicator, Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, getMail } from '@/api/client';
import type { MailMessage } from '@/api/types';
import { Banner, Button } from '@/components/ui';
import { radius, space, useColors } from '@/theme';

interface InboxSheetProps {
  visible: boolean;
  serverUrl: string;
  /** The workspace's inbox; without one, the server's "default" workspace */
  workspace?: string;
  onClose: () => void;
  /** Sign-in codes get a Use button when this is given */
  onUseCode?: (code: string) => void;
  /** Password reset links get an Open button when this is given */
  onOpenLink?: (link: string) => void;
}

/**
 * The server's fake inbox (GET /api/mail), where sign-in codes and password
 * reset links arrive. The phone version of the web app's /mail page.
 */
export function InboxSheet({ visible, serverUrl, workspace, onClose, onUseCode, onOpenLink }: InboxSheetProps) {
  const c = useColors();
  const [messages, setMessages] = useState<MailMessage[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setMessages(null);
    setError(null);
    try {
      setMessages(await getMail(serverUrl, workspace));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not load the inbox.');
    }
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onShow={load} onRequestClose={onClose}>
      <SafeAreaView testID="inbox" style={[styles.screen, { backgroundColor: c.bg }]} edges={['top', 'bottom']}>
        <View style={[styles.header, { borderColor: c.border }]}>
          <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>
            Inbox
          </Text>
          <View style={styles.actions}>
            <Button testID="inbox-refresh" title="Refresh" variant="ghost" size="sm" onPress={load} />
            <Button testID="inbox-close" title="Close" variant="secondary" size="sm" onPress={onClose} />
          </View>
        </View>
        <ScrollView contentContainerStyle={styles.list}>
          <Text style={{ color: c.muted, fontSize: 13 }}>
            {workspace ? `Workspace ${workspace}` : 'The default workspace'}. Newest first.
          </Text>
          {error ? (
            <Banner tone="error" testID="inbox-error">
              {error}
            </Banner>
          ) : messages === null ? (
            <ActivityIndicator testID="inbox-loading" />
          ) : messages.length === 0 ? (
            <Text testID="inbox-empty" style={{ color: c.muted }}>
              No emails yet.
            </Text>
          ) : (
            messages.map((message, index) => (
              <View key={message.id} testID="inbox-message" style={[styles.message, { backgroundColor: c.surface, borderColor: c.border }]}>
                <View style={styles.messageTop}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text testID="inbox-subject" style={[styles.subject, { color: c.text }]}>
                      {message.subject}
                      {index === 0 ? '  · latest' : ''}
                    </Text>
                    <Text style={{ color: c.muted, fontSize: 13 }}>
                      To {message.to} · {new Date(message.sentAt).toLocaleTimeString()}
                    </Text>
                  </View>
                  {message.code && onUseCode ? (
                    <Button testID="inbox-use-code" title="Use" variant="secondary" size="sm" onPress={() => onUseCode(message.code!)} />
                  ) : null}
                  {message.link && onOpenLink ? (
                    <Button testID="inbox-open-link" title="Reset password" size="sm" onPress={() => onOpenLink(message.link!)} />
                  ) : null}
                </View>
                {message.code ? (
                  <Text testID="inbox-code" style={[styles.code, { color: c.text }]}>
                    {message.code}
                  </Text>
                ) : (
                  <Text testID="inbox-text" numberOfLines={4} style={{ color: c.muted, fontSize: 13 }}>
                    {message.text}
                  </Text>
                )}
              </View>
            ))
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: space.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { fontSize: 20, fontWeight: '700' },
  actions: { flexDirection: 'row', gap: space.sm },
  list: { padding: space.lg, gap: space.md },
  message: { gap: space.sm, borderWidth: 1, borderRadius: radius.lg, padding: space.md },
  messageTop: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  subject: { fontSize: 15, fontWeight: '600' },
  code: { fontSize: 20, fontWeight: '700', letterSpacing: 2 },
});

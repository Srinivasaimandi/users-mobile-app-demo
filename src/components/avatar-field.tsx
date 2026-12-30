import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';

import { Button } from '@/components/ui';
import { Avatar } from '@/components/user-row';
import { LIMITS } from '@/lib/user-options';
import { space, useColors } from '@/theme';

/** Bytes in a base64 string */
const base64Bytes = (base64: string) => Math.floor((base64.length * 3) / 4) - (base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0);

/**
 * Opens the photo library. The picker shrinks the picture to fit 256 × 256 and
 * gives it back as a JPEG, as the web form does; the result has to fit the
 * server's 200 KB limit. Null if nothing was chosen.
 */
async function pickAvatar(): Promise<string | null> {
  const result = await launchImageLibrary({
    mediaType: 'photo',
    selectionLimit: 1,
    maxWidth: LIMITS.avatarSize,
    maxHeight: LIMITS.avatarSize,
    quality: 0.8,
    includeBase64: true,
  });
  if (result.didCancel) return null;
  const asset = result.assets?.[0];
  if (result.errorCode || !asset?.base64) throw new Error(result.errorMessage ?? 'no picture');
  if (base64Bytes(asset.base64) > LIMITS.avatarMaxBytes) throw new Error('too big');
  return `data:${asset.type ?? 'image/jpeg'};base64,${asset.base64}`;
}

interface AvatarFieldProps {
  value: string | null;
  name: string;
  onChange: (value: string | null) => void;
  error?: string | null;
  onError: (message: string | null) => void;
}

export function AvatarField({ value, name, onChange, error, onError }: AvatarFieldProps) {
  const c = useColors();
  const [busy, setBusy] = useState(false);

  async function choose() {
    onError(null);
    setBusy(true);
    try {
      const picture = await pickAvatar();
      if (picture) onChange(picture);
    } catch {
      onError("That picture couldn't be used. Choose another one.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View testID="avatar-dropzone" style={styles.row}>
      <View testID="avatar-preview" accessibilityLabel={value ? 'Profile picture' : 'No profile picture'}>
        <Avatar user={{ id: -1, name: name || '?', avatar: value }} size={64} />
      </View>
      <View style={styles.body}>
        <View style={styles.buttons}>
          <Button testID="avatar-browse" title={value ? 'Change picture' : 'Choose picture'} variant="secondary" size="sm" busy={busy} onPress={choose} />
          {value ? <Button testID="avatar-remove" title="Remove" variant="ghost" size="sm" disabled={busy} onPress={() => onChange(null)} /> : null}
        </View>
        {error ? (
          <Text testID="user-avatar-error" style={[styles.hint, { color: c.danger }]}>
            {error}
          </Text>
        ) : (
          <Text testID="avatar-file-name" style={[styles.hint, { color: c.muted }]}>
            {value ? 'Shrunk to 256 px for upload' : 'Optional. Square pictures look best.'}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  body: { flex: 1, gap: space.xs },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  hint: { fontSize: 13 },
});

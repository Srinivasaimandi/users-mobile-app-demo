import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui';
import { Avatar } from '@/components/user-row';
import { LIMITS } from '@/lib/user-options';
import { space, useColors } from '@/theme';

/** Bytes in a base64 string */
const base64Bytes = (base64: string) => Math.floor((base64.length * 3) / 4) - (base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0);

/**
 * Shrinks a picture to fit 256 × 256 and saves it as a JPEG data URL, as the
 * web form does, lowering the quality until it fits the server's 200 KB limit.
 */
async function toAvatarDataUrl(asset: ImagePicker.ImagePickerAsset): Promise<string> {
  const context = ImageManipulator.manipulate(asset.uri);
  const longest = Math.max(asset.width, asset.height);
  if (longest > LIMITS.avatarSize) {
    // Both sides given: the browser version can't work out a missing one
    const scale = LIMITS.avatarSize / longest;
    context.resize({ width: Math.round(asset.width * scale), height: Math.round(asset.height * scale) });
  }
  const image = await context.renderAsync();
  for (const compress of [0.9, 0.7, 0.5]) {
    const { base64 } = await image.saveAsync({ format: SaveFormat.JPEG, compress, base64: true });
    if (base64 && base64Bytes(base64) <= LIMITS.avatarMaxBytes) return `data:image/jpeg;base64,${base64}`;
  }
  throw new Error('too big');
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
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: 'images', allowsEditing: true, aspect: [1, 1], quality: 1 });
    if (result.canceled || !result.assets?.[0]) return;
    setBusy(true);
    try {
      onChange(await toAvatarDataUrl(result.assets[0]));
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

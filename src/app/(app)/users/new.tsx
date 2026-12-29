import { StyleSheet, View } from 'react-native';

import { StateView } from '@/components/state-view';
import { UserForm } from '@/components/user-form';
import { goBack } from '@/lib/navigation';
import { useSession } from '@/session';
import { space, useColors } from '@/theme';

export default function NewUserScreen() {
  const c = useColors();
  const { me } = useSession();
  return (
    <View style={[styles.screen, { backgroundColor: c.bg }]}>
      {me && me.access !== 'admin' ? (
        <View style={styles.content}>
          <StateView testID="detail-state" title="Viewers can't add users" text="Ask an admin to make this change." actionLabel="Go back" onAction={() => goBack('/')} />
        </View>
      ) : (
        <UserForm user={null} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: space.lg },
});

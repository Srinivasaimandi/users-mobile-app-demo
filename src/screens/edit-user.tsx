import { useRoute, type RouteProp } from '@react-navigation/native';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { StateView } from '@/components/state-view';
import { UserForm } from '@/components/user-form';
import { goBack } from '@/lib/navigation';
import type { AppParamList } from '@/navigation/types';
import { useUser } from '@/lib/use-user';
import { isProtected } from '@/lib/user-options';
import { useSession } from '@/session';
import { space, useColors } from '@/theme';

export default function EditUserScreen() {
  const c = useColors();
  const { me } = useSession();
  const rawId = useRoute<RouteProp<AppParamList, 'EditUser'>>().params.id;
  const { state, retry } = useUser(rawId);

  let blocked: { title: string; text: string } | null = null;
  if (me && me.access !== 'admin') blocked = { title: "Viewers can't edit users", text: 'Ask an admin to make this change.' };
  else if (state.kind === 'loaded' && isProtected(state.user.id)) blocked = { title: `${state.user.name} can't be edited`, text: 'This user is protected.' };
  else if (state.kind === 'notFound') blocked = { title: 'User not found', text: state.message };

  return (
    <View style={[styles.screen, { backgroundColor: c.bg }]}>
      {blocked ? (
        <View style={styles.content}>
          <StateView testID="detail-state" title={blocked.title} text={blocked.text} actionLabel="Go back" onAction={() => goBack()} />
        </View>
      ) : state.kind === 'loading' ? (
        <View testID="detail-loading" style={styles.center}>
          <ActivityIndicator />
        </View>
      ) : state.kind === 'error' ? (
        <View style={styles.content}>
          <StateView testID="detail-state" title="Couldn't load this user" text={state.message} actionLabel="Try again" onAction={retry} />
        </View>
      ) : state.kind === 'loaded' ? (
        <UserForm user={state.user} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: space.lg },
});

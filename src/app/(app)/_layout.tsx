import { router, Stack } from 'expo-router';
import { View } from 'react-native';

import { Button } from '@/components/ui';
import { ReferenceDataProvider } from '@/lib/reference-data';
import { useSession } from '@/session';

export default function AppLayout() {
  return (
    <ReferenceDataProvider>
      <Stack screenOptions={{ headerBackButtonDisplayMode: 'minimal' }}>
        <Stack.Screen name="index" options={{ title: 'Users', headerRight: () => <ListHeaderButtons /> }} />
        <Stack.Screen name="users/[id]/index" options={{ title: 'User' }} />
        {/* Forms open as sheets on iOS, like the web app's dialog */}
        <Stack.Screen name="users/[id]/edit" options={{ title: '', presentation: 'modal' }} />
        <Stack.Screen name="users/new" options={{ title: '', presentation: 'modal' }} />
        <Stack.Screen name="users/import" options={{ title: '', presentation: 'modal' }} />
      </Stack>
    </ReferenceDataProvider>
  );
}

function ListHeaderButtons() {
  const { me, signOut } = useSession();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      {me?.access === 'admin' ? <Button testID="add-user-button" title="Add" size="sm" onPress={() => router.push('/users/new')} /> : null}
      <Button testID="logout-button" title="Sign out" variant="ghost" size="sm" onPress={() => signOut('You signed out.')} />
    </View>
  );
}

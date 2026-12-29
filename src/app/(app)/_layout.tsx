import { Stack } from 'expo-router';

import { Button } from '@/components/ui';
import { useSession } from '@/session';

export default function AppLayout() {
  const { signOut } = useSession();
  return (
    <Stack>
      <Stack.Screen
        name="index"
        options={{
          title: 'Users',
          headerLargeTitle: false,
          headerRight: () => (
            <Button testID="logout-button" title="Sign out" variant="ghost" size="sm" onPress={() => signOut('You signed out.')} />
          ),
        }}
      />
    </Stack>
  );
}

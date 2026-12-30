import { DarkTheme, DefaultTheme, NavigationContainer, type LinkingOptions } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useColorScheme, View } from 'react-native';

import { Button } from '@/components/ui';
import { navigationRef, push } from '@/lib/navigation';
import { ReferenceDataProvider } from '@/lib/reference-data';
import type { AppParamList, AuthParamList, RootParamList } from '@/navigation/types';
import EditUserScreen from '@/screens/edit-user';
import ForgotPasswordScreen from '@/screens/forgot-password';
import ImportUsersScreen from '@/screens/import-users';
import NewUserScreen from '@/screens/new-user';
import RegisterScreen from '@/screens/register';
import ResetPasswordScreen from '@/screens/reset-password';
import SignInScreen from '@/screens/sign-in';
import UserDetailScreen from '@/screens/user-detail';
import UsersScreen from '@/screens/users';
import VerifyScreen from '@/screens/verify';
import { useSession } from '@/session';

const AuthStack = createNativeStackNavigator<AuthParamList>();
const AppStack = createNativeStackNavigator<AppParamList>();

// usersapp:// links open screens directly,
// e.g. usersapp://reset-password?token=… or usersapp://users/6
const linking: LinkingOptions<RootParamList> = {
  prefixes: ['usersapp://'],
  config: {
    screens: {
      SignIn: 'sign-in',
      Register: 'register',
      ForgotPassword: 'forgot-password',
      ResetPassword: 'reset-password',
      Verify: 'verify',
      Users: '',
      NewUser: 'users/new',
      ImportUsers: 'users/import',
      User: 'users/:id',
      EditUser: 'users/:id/edit',
    },
  },
};

/** Signed out, the auth screens; signed in, the app's. Swapping them is what signing in and out does. */
export function RootNavigator() {
  const scheme = useColorScheme();
  const { status, pending } = useSession();

  // Nothing to show until a remembered session has been checked
  if (status === 'loading') return null;

  return (
    <NavigationContainer ref={navigationRef} theme={scheme === 'dark' ? DarkTheme : DefaultTheme} linking={linking}>
      {status === 'signedIn' ? (
        <ReferenceDataProvider>
          <AppStack.Navigator screenOptions={{ headerBackButtonDisplayMode: 'minimal' }}>
            <AppStack.Screen name="Users" component={UsersScreen} options={{ title: 'Users', headerRight: renderListHeaderButtons }} />
            <AppStack.Screen name="User" component={UserDetailScreen} options={{ title: 'User' }} />
            {/* Forms open as sheets, like the web app's dialogs */}
            <AppStack.Group screenOptions={{ presentation: 'modal', title: '' }}>
              <AppStack.Screen name="EditUser" component={EditUserScreen} />
              <AppStack.Screen name="NewUser" component={NewUserScreen} />
              <AppStack.Screen name="ImportUsers" component={ImportUsersScreen} />
            </AppStack.Group>
          </AppStack.Navigator>
        </ReferenceDataProvider>
      ) : (
        <AuthStack.Navigator screenOptions={{ headerShown: false }}>
          <AuthStack.Screen name="SignIn" component={SignInScreen} />
          <AuthStack.Screen name="Register" component={RegisterScreen} />
          <AuthStack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
          <AuthStack.Screen name="ResetPassword" component={ResetPasswordScreen} />
          {/* Only while a two-step sign-in waits for its code; cancelling it takes the screen away */}
          {pending !== null ? <AuthStack.Screen name="Verify" component={VerifyScreen} /> : null}
        </AuthStack.Navigator>
      )}
    </NavigationContainer>
  );
}

const renderListHeaderButtons = () => <ListHeaderButtons />;

function ListHeaderButtons() {
  const { me, signOut } = useSession();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      {me?.access === 'admin' ? <Button testID="add-user-button" title="Add" size="sm" onPress={() => push({ name: 'NewUser' })} /> : null}
      <Button testID="logout-button" title="Sign out" variant="ghost" size="sm" onPress={() => signOut('You signed out.')} />
    </View>
  );
}

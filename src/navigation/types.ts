// Every screen and what it's opened with. Signed out, only the auth screens
// exist; signed in, only the app screens.

export type AuthParamList = {
  SignIn: undefined;
  Register: undefined;
  ForgotPassword: undefined;
  ResetPassword: { token?: string } | undefined;
  /** Only while a two-step sign-in is waiting for its code */
  Verify: undefined;
};

export type AppParamList = {
  Users: undefined;
  User: { id: string };
  EditUser: { id: string };
  NewUser: undefined;
  ImportUsers: undefined;
};

export type RootParamList = AuthParamList & AppParamList;

export type ScreenName = keyof RootParamList;

/** A screen to go to, with its params when it takes any */
export type Route = { [N in ScreenName]: undefined extends RootParamList[N] ? { name: N; params?: RootParamList[N] } : { name: N; params: RootParamList[N] } }[ScreenName];

declare global {
  namespace ReactNavigation {
    interface RootParamList extends AuthParamList, AppParamList {}
  }
}

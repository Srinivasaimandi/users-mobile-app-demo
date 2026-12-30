This is a React Native (0.88, no Expo) app for Android, with iOS to follow. It is the mobile client of the users-app-demo API, built for practising test automation: keep every `testID` stable and named like the web app's `data-testid`s.

## Layout

- `index.js` registers `src/App.tsx`.
- `src/navigation/` has the two screen stacks (signed out, signed in), their params (`types.ts`) and the `usersapp://` link paths. Navigate with the helpers in `src/lib/navigation.ts` (`push`, `replace`, `goBack(fallback)`, `dismissTo`).
- `src/screens/` holds one file per screen; `src/components/` and `src/lib/` hold the rest.
- `android/` and `ios/` are checked-in native projects: edit them directly (app id `com.usersappdemo.mobile`, link scheme `usersapp`).
- `server/` is the users-app-demo API as a git submodule. Don't edit it here; change users-app-demo and run `npm run server:update`.

## Commands

- `npm run dev`: the API (port 9899), then Metro. `npm run android`: build, install and open the debug app.
- `npm run server`: only the API.
- Before declaring work done: `npm run typecheck` and `npm run lint`, then build with `npm run android` (or `cd android && ./gradlew assembleDebug`) and check the change on an emulator.

## Rules

- New native libraries must support React Native's New Architecture and iOS as well as Android. After adding one, rebuild the app (`npm run android`); Metro reloads alone are not enough.
- Imports use `@/…` for `src/…` (Babel `module-resolver` and `tsconfig.json` paths).
- The React Compiler is on (Babel plugin): don't add `useMemo`/`useCallback` by hand without a reason.

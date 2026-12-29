# Users App (mobile)

An iOS and Android app for the users side of [users-app-demo](https://github.com/srinivasaimandi/users-app-demo): sign in (including two-step verification), the users list, and sign out. Like the web app, it is meant for practising test automation, so every element a test needs has a stable `testID`, named like the web app's `data-testid`s.

Built with Expo (SDK 58), Expo Router and TypeScript. It talks to the same REST API as the web app and needs no changes to the server.

## Running it

1. Start the API (in the users-app-demo repo): `npm install && npm start`. It listens on port 9899.
2. In this folder: `npm install`, then `npm start`.
3. Open the app:
   - **On a phone:** install Expo Go and scan the QR code. The phone must be on the same Wi-Fi as the computer.
   - **iOS Simulator / Android emulator:** press `i` or `a` (needs Xcode or Android Studio).

The app looks for the API on the computer Metro runs on, port 9899, so on a phone it usually works without any setup. If it can't connect, tap **Server → Change** on the sign-in screen, enter the computer's address (for example `http://192.168.1.10:9899`), and use **Test connection**. You can also set `EXPO_PUBLIC_API_URL` (see `.env.example`).

> **Web:** `npm run web` runs the app in a browser, but the API sends no CORS headers, so a browser on another port can't call it. Use a phone, a simulator or an emulator.

## What it does

| Screen | |
|---|---|
| **Sign in** | Username and password, *Remember me* (30 days, like the web app), the demo account, and server settings: API address and an optional workspace (`x-workspace`). |
| **Two-step verification** | For users with `twoFactor: true`. Enter the 6-digit code, send a new one, or open the **Inbox** (the server's fake mailbox, `GET /api/mail`) to read it. Wrong codes, expired codes and too many attempts show the server's message. |
| **Users** | Who is signed in (admin, or viewer and read only) and their workspace. Search (it waits until you stop typing), filters by role and status, sort, pull to refresh, and infinite scroll, 10 users at a time. Shows loading placeholders, empty and error states, and a retry. |

**Sessions.** The app sends its API key in the `x-api-key` header. With *Remember me* the key is kept in the Keychain or Keystore (`expo-secure-store`) until it expires. Without it, closing the app signs you out. If the server rejects the key (expired, signed out elsewhere, account deleted, server restarted), the app goes back to the sign-in screen and shows why.

Editing, adding and deleting users, registration and password reset are not in this version.

## Automating it

`testID` becomes the accessibility identifier on iOS and the `resource-id` on Android, so Appium (`~id` / `id`), Maestro (`id:`) and Detox (`by.id`) can all find elements by it.

| Screen | testIDs |
|---|---|
| Sign in | `page-title`, `login-form`, `login-notice`, `login-error`, `username-input`, `username-error`, `password-input`, `password-error`, `toggle-password`, `remember-me-checkbox`, `login-submit`, `demo-account`, `use-demo-account`, `server-settings-toggle`, `server-url`, `server-url-input`, `workspace-input`, `workspace-error`, `server-test-button`, `server-check-result`, `server-save-button` |
| Verify | `verify-form`, `verify-notice`, `login-error`, `code-input`, `verify-submit`, `resend-code`, `open-inbox-link`, `verify-back`; inbox: `inbox`, `inbox-message`, `inbox-code`, `inbox-use-code`, `inbox-refresh`, `inbox-close`, `inbox-empty`, `inbox-error` |
| Users | `current-user`, `current-user-name`, `current-user-access`, `workspace-info`, `workspace-id`, `logout-button`, `search-input`, `search-clear`, `role-filter`, `status-filter`, `sort-select`, `clear-filters`, `list-summary`, `refresh-error`, `users-list`, `pull-to-refresh`, `table-loading`, `loading-row`, `table-state`, `table-state-title`, `table-state-text`, `table-state-action`, `scroll-loading`, `scroll-error`, `scroll-error-text`, `scroll-retry`, `scroll-end` |
| User row | `user-row-<id>` containing `user-avatar`, `user-name`, `user-email`, `user-username`, `user-role`, `user-status`, `user-access`, `protected-badge` |
| Filter sheets | `<filter>-sheet`, `<filter>-option-<value>` (`all` for no filter), `<filter>-backdrop`, where `<filter>` is `role-filter`, `status-filter` or `sort-select`. Sort values are API sort values, for example `sort-select-option--experience`. |

Sample [Maestro](https://maestro.mobile.dev) flows are in `.maestro/`:

```sh
maestro test .maestro/sign-in-and-list.yaml
maestro test .maestro/two-step-sign-in.yaml   # see the file for the one-time setup
# In Expo Go instead of a development build:
maestro test -e APP_ID=host.exp.exponent .maestro/sign-in-and-list.yaml
```

The server's own helpers work here too: slow or flaky responses (`PUT /api/test/timing`), short sessions (`PUT /api/test/session`) and seeding more users (`POST /api/test/seed`). The list's loading, error and retry states are there to practise waits.

## Project layout

```
src/
  app/              screens (Expo Router)
    _layout.tsx     session provider and protected routes
    sign-in.tsx
    verify.tsx      two-step code and inbox
    (app)/index.tsx users list
  api/              API client and response types
  components/       buttons, fields, banners, badges, user row, picker sheet
  lib/              server address, storage, list loading, role and country labels
  session.tsx       sign-in state
  theme.ts          colours from the web app, light and dark
.maestro/           sample test flows
```

Check your work with `npx expo lint` and `npx tsc --noEmit`. Building store apps without Xcode or Android Studio: `npx eas-cli@latest build`.

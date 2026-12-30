# Users App (mobile)

An Android app (with iOS to follow) for the users side of [users-app-demo](https://github.com/srinivasaimandi/users-app-demo): sign in (including two-step verification), registering, resetting a forgotten password, the users list, each user's details, and adding, editing and deleting users. Like the web app, it is meant for practising test automation, so every element a test needs has a stable `testID`, named like the web app's `data-testid`s.

Built with React Native 0.88 (no Expo), React Navigation and TypeScript. It talks to the same REST API as the web app and needs no changes to the server, which comes with this repo.

## Quick start

You need:
- [Node.js](https://nodejs.org) 22 or later, and git;
- Java 17 (JDK);
- the Android SDK and an emulator, most easily from [Android Studio](https://developer.android.com/studio) (or an Android phone with USB debugging on).

See React Native's [environment setup](https://reactnative.dev/docs/set-up-your-environment) for Java and the Android SDK, including `ANDROID_HOME`.

```sh
git clone --recurse-submodules https://github.com/Srinivasaimandi/users-mobile-app-demo.git
cd users-mobile-app-demo
npm install
npm run dev          # the API on port 9899, then Metro
```

Start an emulator (or plug in a phone), then in a second terminal:

```sh
npm run android      # builds the app, installs it and opens it
```

Sign in with the demo account: tap **Use** next to it on the sign-in screen, then **Sign in**. Ctrl+C in the first terminal stops Metro and the API.

## Running it

### Where the API comes from

[users-app-demo](https://github.com/srinivasaimandi/users-app-demo) is a git submodule in `server/`, pinned to a known-good commit, so everyone runs the same version of the API. `npm run dev` and `npm run server` start it from there.

The first run gets the API's code if `server/` is empty, and installs its packages. Later runs start straight away and install again only when the API's packages change.

- **In a clone made without `--recurse-submodules`**, the first run fetches the submodule. To fetch it yourself: `git submodule update --init server`.
- **In a zip download** (GitHub's **Code → Download ZIP**), `server/` is empty, because zips leave submodules out. The first run downloads the same pinned commit from GitHub instead. That commit is in `package.json` under `usersApi`.

### Commands

| Command | |
|---|---|
| `npm run dev` | The API, then Metro (the JavaScript bundler). Extra arguments go to Metro, e.g. `npm run dev -- --reset-cache`. |
| `npm run android` | Builds the debug app, installs it on the running emulator or connected phone, and opens it. Needs Metro running. |
| `npm run server` | Only the API, for when Metro runs elsewhere or for API tests. Swagger is at http://localhost:9899/api-docs and the web app at http://localhost:9899. |
| `npm start` | Only Metro, with an API you run yourself. |
| `npm run lint`, `npm run typecheck` | ESLint and TypeScript checks. |
| `npm run server:update` | Moves `server/` to the latest users-app-demo `main` and updates the pinned commit (see below). |

### Getting later changes

`git pull` updates the app but not `server/`. If the app now pins a newer API, `npm run dev` says so. Pull both together:

```sh
git pull --recurse-submodules
```

Or tell git to do that on every pull, once per clone:

```sh
git config submodule.recurse true
```

### Updating the API to a newer users-app-demo

After changes are merged to users-app-demo `main`, move this repo to them and commit, so everyone gets that version:

```sh
npm run server:update
git add server package.json
git commit -m "Update the users API"
git push
```

`npm run server:update` moves the submodule and also writes the new commit into `package.json` (`usersApi.commit`), which is what zip downloads use. Commit both together.

### Ports and the server address

If port 9899 already has the users API running, the launcher uses it. If another program has the port, choose another one with `API_PORT=9900 npm run server`, and point the app at it as below.

**Where the app looks for the API.** On the Android emulator, `http://10.0.2.2:9899` (the emulator's name for the computer it runs on), so it works without any setup. On a phone, change it on the sign-in screen: tap **Server → Change**, enter the computer's address (for example `http://192.168.1.10:9899`; the phone must be on the same Wi-Fi), and use **Test connection**. With a phone on USB you can instead run `adb reverse tcp:9899 tcp:9899` and use `http://localhost:9899`.

**Release builds** talk to the API over plain `http` too (allowed in `AndroidManifest.xml`), because the API runs on your own computer.

## What it does

| Screen | |
|---|---|
| **Sign in** | Username and password, *Remember me* (30 days, like the web app), the demo account, and server settings: API address and an optional workspace (`x-workspace`). |
| **Create an account** | Name, email, username, password (with the server's rules ticked off as you type) and confirmation, and two-step verification if wanted. Accounts are always viewers. Without a workspace set, the server makes a new one; the app switches to it, so you go back to sign in with your username filled in, ready to sign in there. |
| **Forgot password** | Enter the account's email (looked for in the workspace from the server settings, or the server's default workspace). The answer is the same whether or not the email has an account. The reset link arrives in the **Inbox**; **Reset password** there opens the next screen. You can also paste a link from elsewhere (**I have a link**). |
| **Choose a new password** | Checks the link first (used, expired or replaced links say so and offer a new one), shows whose password it is, then the rules checklist, new password and confirmation. Afterwards you're back at sign in with the username filled in; the old password stops working and other sessions are signed out. The demo accounts can't be reset: their email says so. |
| **Two-step verification** | For users with `twoFactor: true`. Enter the 6-digit code, send a new one, or open the **Inbox** (the server's fake mailbox, `GET /api/mail`) to read it. Wrong codes, expired codes and too many attempts show the server's message. |
| **Users** | Who is signed in (admin, or viewer and read only) and their workspace. Search (it waits until you stop typing), filters by role and status, sort, pull to refresh, and infinite scroll, 10 users at a time. Shows loading placeholders, empty and error states, and a retry. Tap a user to open them; admins also get **Add**. **Export** saves everyone matching the search and filters as `users.csv`, in the list's order (the share sheet: save it to Files or Drive, or send it by email). Admins also get **Import**, **Select** and **Reset**, which (after a confirmation) puts the workspace back to the original sample users and clears the search and filters, as on the web. |
| **Select and bulk actions** (admins) | **Select**, or a long press on a user, shows a checkbox on each row and **Select all** for the users loaded so far. Protected users can't be ticked. The bar at the top shows how many are selected, **Export** for just those users, **Delete** (with the web app's confirmation; all or nothing on the server) and ✕ to clear. **Done** leaves selection. |
| **Import users** (admins) | Choose a `.csv` file of up to 1 MB with the system file picker. **Download a sample file** saves the server's sample, and **Use the sample file** picks it straight away (handy for tests, where the system picker is hard to drive). All or nothing: if any row is refused, nothing is added and every failing row is listed ("Row 3: …"; row 1 is the header). Importing the sample twice shows that. |
| **User details** | Every field, as on the web detail page (empty ones show a dash). Admins get **Edit** and **Delete** (with a confirmation), except for the protected users `admin` and `srinivasaimandi`. |
| **Add / edit user** | The web form's fields and rules: name, email, username (checked as you type; Save waits for the check), password (blank keeps the current one when editing), access, two-step verification, picture (from the photo library, shrunk to 256 px, under the server's 200 KB limit), role, country (searched on the server as you type), date of birth (system date picker, ages 16–100), experience (slider and −/+), status, skills and bio (500 characters, with a counter). Role, country, date of birth and a skill are required, as on the web. Errors show under each field; the server's own errors show at the top and on the field it names. |

Saved changes show in a toast that goes away after 4 seconds, and the list behind updates without reloading. Editing your own access takes effect straight away, and deleting your own account (on its own or in a bulk delete) signs you out. Like the web app, the built-in `admin` user (id 0) is never shown. Viewers can only read: the add and edit screens tell them so, even when opened from a link.

**Sessions.** The app sends its API key in the `x-api-key` header. With *Remember me* the key is kept in the Keychain or Keystore (`react-native-keychain`) until it expires. Without it, closing the app signs you out. If the server rejects the key (expired, signed out elsewhere, account deleted, server restarted), the app goes back to the sign-in screen and shows why.

## Automating it

`testID` becomes the accessibility identifier on iOS and the `resource-id` on Android, so Appium (`~id` / `id`), Maestro (`id:`) and Detox (`by.id`) can all find elements by it.

| Screen | testIDs |
|---|---|
| Sign in | `page-title`, `login-form`, `login-notice`, `login-error`, `username-input`, `username-error`, `password-input`, `password-error`, `toggle-password`, `remember-me-checkbox`, `login-submit`, `forgot-password-link`, `register-link`, `demo-account`, `use-demo-account`, `server-settings-toggle`, `server-url`, `server-url-input`, `workspace-input`, `workspace-error`, `server-test-button`, `server-check-result`, `server-save-button` |
| Register | `page-title`, `register-form`, `register-error`, `register-name-input`, `register-email-input`, `register-username-input`, `register-password-input`, `toggle-password`, `password-rules` (each `password-rule-<id>`: `length`, `upper`, `lower`, `number`, `symbol`, `spaces`, `username`; its accessibility label ends in "done" or "not yet"), `register-confirm-input`, `register-two-factor-checkbox`, `register-submit`, `signin-link`. Field errors: `register-<field>-error`. |
| Forgot password | `forgot-form`, `forgot-error`, `forgot-email-input`, `forgot-submit`, `forgot-sent`, `forgot-sent-text`, `open-inbox-link`, `have-link-button`, `send-again-button`, `signin-link` |
| Reset password | `reset-sub`, `reset-loading`, `reset-form`, `password-rules`, `reset-password-input`, `reset-password-error`, `reset-confirm-input`, `reset-confirm-error`, `toggle-password`, `reset-submit`, `reset-invalid`, `reset-error`, `request-new-link`, `signin-link`; without a link: `reset-link-form`, `reset-link-input`, `reset-link-error`, `reset-link-submit` |
| Inbox | `inbox`, `inbox-message`, `inbox-subject`, `inbox-code`, `inbox-text`, `inbox-use-code`, `inbox-open-link`, `inbox-refresh`, `inbox-close`, `inbox-loading`, `inbox-empty`, `inbox-error` |
| Verify | `verify-form`, `verify-notice`, `login-error`, `code-input`, `verify-submit`, `resend-code`, `open-inbox-link`, `verify-back` |
| Users | `current-user`, `current-user-name`, `current-user-access`, `workspace-info`, `workspace-id`, `logout-button`, `search-input`, `search-clear`, `role-filter`, `status-filter`, `sort-select`, `clear-filters`, `list-summary`, `refresh-error`, `users-list`, `pull-to-refresh`, `table-loading`, `loading-row`, `table-state`, `table-state-title`, `table-state-text`, `table-state-action`, `scroll-loading`, `scroll-error`, `scroll-error-text`, `scroll-retry`, `scroll-end` |
| List actions | `list-actions` with `export-button`, `import-button`, `select-button` ("Select"), `reset-data-button`; while selecting, `selection-actions` with `select-all-checkbox` and `select-button` ("Done"). Bulk bar: `bulk-bar`, `selected-count` ("2 selected"), `bulk-export-button`, `bulk-delete-button`, `clear-selection`. Checkboxes have the checkbox role and a checked state (`select-all-checkbox` can be mixed). |
| Import | `import-dialog`, `import-form`, `import-title`, `import-error`, `import-error-message`, `import-error-rows` (each `import-error-row`), `import-dropzone`, `import-file-name`, `import-browse`, `import-sample-link`, `import-use-sample`, `import-cancel`, `import-submit` |
| User row | `user-row-<id>` (tap to open; long press to select) containing `row-checkbox` while selecting, `user-avatar`, `user-name`, `user-email`, `user-username`, `user-role`, `user-status`, `user-access`, `protected-badge`; `add-user-button` in the header for admins |
| User details | `user-detail`, `detail-loading`, `detail-avatar`, `detail-name`, `detail-email`, `detail-status`, `detail-protected-badge`, `detail-edit-button`, `detail-delete-button`, `detail-id`, `detail-username`, `detail-access`, `detail-two-factor`, `detail-role`, `detail-country`, `detail-dob`, `detail-experience`, `detail-skills` (each `detail-skill`), `detail-bio`; not found or errors: `detail-state`, `detail-state-title`, `detail-state-text`, `detail-state-action` |
| Add / edit form | `user-form`, `user-dialog-title`, `user-form-error`, `user-name-input`, `user-email-input`, `user-username-input`, `user-username-status`, `user-password-input`, `password-hint`, `user-access-select` (`user-access-admin`, `user-access-viewer`), `user-two-factor-checkbox`, `avatar-dropzone`, `avatar-preview`, `avatar-browse`, `avatar-remove`, `avatar-file-name`, `user-role-select` (sheet options `user-role-select-option-<role>`), `user-role-value`, `country-combobox`, `user-country-value`, `user-dob-input`, `user-dob-value`, `user-experience-slider`, `user-experience-value`, `user-experience-decrease`, `user-experience-increase`, `user-status-group` (`user-status-<status>`), `user-skills-group` (`user-skill-<skill>`), `user-bio-input`, `user-bio-counter`, `user-dialog-cancel`, `user-dialog-save`. Each field's error is `user-<field>-error` (`user-dob-error` for the date). |
| Country picker | `country-listbox`, `user-country-input` (search), `country-option-<code>`, `country-option-none`, `country-loading`, `country-empty`, `country-error`, `country-close` |
| Date picker (iOS) | `user-dob-sheet`, `user-dob-picker`, `user-dob-done`, `user-dob-cancel`. On Android the system date dialog opens. |
| Dialogs and toasts | `confirm-dialog`, `confirm-title`, `confirm-message`, `confirm-cancel`, `confirm-ok`; `toasts`, each `toast` |
| Filter sheets | `<filter>-sheet`, `<filter>-option-<value>` (`all` for no filter), `<filter>-backdrop`, where `<filter>` is `role-filter`, `status-filter` or `sort-select`. Sort values are API sort values, for example `sort-select-option--experience`. |

Sample [Maestro](https://maestro.mobile.dev) flows are in `.maestro/`:

```sh
maestro test .maestro/sign-in-and-list.yaml
maestro test .maestro/two-step-sign-in.yaml   # see the file for the one-time setup
maestro test .maestro/edit-and-delete-user.yaml
maestro test .maestro/register-and-reset-password.yaml
maestro test .maestro/import-and-bulk-delete.yaml
```

The server's own helpers work here too: slow or flaky responses (`PUT /api/test/timing`), short sessions (`PUT /api/test/session`) and seeding more users (`POST /api/test/seed`). The list's loading, error and retry states are there to practise waits.

## Project layout

```
index.js            entry point
src/
  App.tsx           providers: safe area, session, toasts
  navigation/       the signed-out and signed-in screen stacks, usersapp:// links
  screens/          sign in, two-step code, register, forgot and reset password,
                    the users list, a user's details, and the add, edit and import screens
  api/              API client and response types
  components/       buttons, fields, banners, user row, sheets and dialogs, the user form and its pickers
  lib/              server address, storage, list and user loading, the form's rules and option lists, CSV files
  session.tsx       sign-in state
  theme.ts          colours from the web app, light and dark
android/            the Android project (Gradle); app id com.usersappdemo.mobile
ios/                the iOS project, set up but not built yet
.maestro/           sample test flows
scripts/server.js   runs the API from server/ (npm run server / npm run dev)
server/             the users API: the users-app-demo repo as a git submodule
```

Check your work with `npm run lint` and `npm run typecheck`. A release APK: `cd android && ./gradlew assembleRelease` (it's signed with the debug key; set up your own signing key before publishing).

**iOS later.** The `ios/` project is there, with the app's name, photo permission text and `usersapp://` links set. Building it needs a Mac with Xcode: `bundle install`, `cd ios && bundle exec pod install`, then `npm run ios`. Every library the app uses supports iOS.

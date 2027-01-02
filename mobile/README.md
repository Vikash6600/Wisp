# Wisp Mobile

The Expo project uses the approved planner design in an offline WebView. A native bridge provides SQLite, Google sign-in and Drive access. No desktop OAuth secret, website, backend or mandatory account is needed.

## Try on a phone

From the Wisp repository, install the root dependencies first. Use Node 24 and pnpm 10.

```powershell
pnpm install
cd mobile
pnpm install
pnpm start
```

Use Expo Go compatible with SDK 58 on the same Wi-Fi and scan the terminal QR. In the first-run sheet choose **Continue on this device**. Create a task, close and reopen the app, and check it in Week and Overview. Expo Go and a native install have separate SQLite databases. Keep using the same development server URL in Expo Go.

## Android testing

Use [the standalone preview](Wisp-Android-Preview.apk) to test without Metro. See [QA results and upgrade notes](QA.md).

## Android development APK

The locally built `Wisp-Android-Dev.apk` targets ARM64 phones. Transfer it to the phone, install it and open Wisp. This debug build needs Metro. In the Wisp development launcher, enter the address printed by Metro using `http://` in place of `exp://`. On a trusted Wi-Fi connection the current development address is `http://192.168.0.7:8081`. Use the new LAN address if it changes. For a standalone install, use the preview build profile with a registered signing certificate.

## Native Google sign-in

Google sign-in needs a custom native build. Follow the [Expo setup](https://react-native-google-signin.github.io/docs/setting-up/expo). Use the **same Google Cloud project as Wisp for Windows** for the private Drive app data folder. Enable Google Drive API, configure Google Auth Platform for email, profile and `https://www.googleapis.com/auth/drive.appdata`, and add the testing account when the consent screen is in testing.

- **Android** — register an Android OAuth client with package `app.wisp.planner` and the signing certificate SHA-1. This local generated debug keystore has fingerprint `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25`. Verify the actual signing key with `keytool -list -v -keystore android/app/debug.keystore -alias androiddebugkey -storepass android`. Register a separate fingerprint for other signing keys. Android identifies the client by package and certificate. No client secret belongs in the app.
- **iOS** — register an iOS OAuth client for `app.wisp.planner`. Copy `.env.example` to `.env` inside mobile and set `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` before generating the native project. Expo config adds the reversed URL scheme. Rebuild after changing this value.

Stop the Expo Go server before starting a native development build. With Android SDK 37, JDK 21 and a USB debugging phone visible in `adb devices`, run `pnpm android`. On macOS with Xcode use `pnpm ios --device`. For an already installed development client use `pnpm dev`. Run `pnpm exec expo prebuild --platform android --no-install` after Android config changes. The Windows config plugin shortens CMake object paths for Ninja. The optional EAS preview profile builds an internally distributed Android APK. EAS requires your own project, signing credentials and access to the full repository.

## Verify sync

1. Start with a test planner. Open **Settings → Cloud sync** and enter the Windows passphrase if the remote planner is encrypted. Blank means unencrypted. Tap **Continue with Google** and allow Drive app data.
2. Confirm the timestamp. Check a desktop task on mobile, add a mobile task, then use **Sync now** on Windows. Confirm that the two updates appear and a second sync creates no duplicates.
3. Disable Auto-sync for manual use. While enabled, changes schedule a sync and the foreground app checks on resume and periodically. Sync errors pause automatic runs. Check settings, retry manually and re-enable Auto-sync.
4. Signing out keeps local data bound to that Google account. Passphrases are never stored on disk. Re-enter them after relaunch for encrypted sync. SQLite stores the local planner unencrypted inside the app sandbox.

Mobile pulls desktop snapshots and deltas before uploading new deltas. Desktop handles snapshot compaction. Virtual recurring occurrences are not expanded. Edit recurring, linked and event details on desktop. Mobile shows lists together across spaces and edits the first tag while retaining other tags.

## Development

`pnpm check`, `pnpm test` and `pnpm run export` verify the TypeScript shell, command bus, encrypted sync, Drive adapter and native JS bundles. Run check before exporting. After changing UI scripts, shared sources or prototype styles, rerun `node bundle.mjs` to refresh the ignored generated module. The local build reads the shared repository source, so keep this folder inside Wisp.

## Layout and device checks

Run `pnpm run test:layout` with Edge installed, or set `WISP_BROWSER=chrome` for an installed Chrome. The Playwright suite uses a simulated native bridge and checks five viewport sizes, safe insets, reduced motion, navigation, tasks, archive, all palettes, theme reload and day rollover. Use an Android emulator or physical device as well. Browser tests cannot verify the native WebView message origin, system bars, keyboard or SQLite persistence.

For a local Android test build with embedded JavaScript, run `pnpm check`, generate Android as above, then run `.\gradlew.bat :app:assembleRelease "-PreactNativeArchitectures=arm64-v8a,x86_64"` from `mobile/android` with NODE_ENV set to production. The generated local build uses a **debug signing key**. Keep it for testing only. Installing over the development client replaces the launcher while preserving local planner data if the signing key matches. Expo Go uses separate storage.


## Android APK delivery

[Wisp Android APK](../.github/workflows/build-mobile.yml) runs for relevant pushes to `main` and same-repository pull requests targeting `main` when opened, updated or reopened. A merge can therefore produce a second APK. Fork and Dependabot PRs are skipped. The path filter includes mobile source, shared planner code, prototype assets used by the app, the animated wordmark and pipeline files. Documentation-only changes are excluded.

For manual delivery, open **Actions → Wisp Android APK → Run workflow**, select **main**, choose **preview** or **production**, and optionally enter comma-separated addresses in `notify_email`. Both profiles build an APK for internal installation. Production uses the production Expo environment and does not publish to a store.

The email includes the PR or branch, build profile, a **Download Test APK** button linked to the EAS artifact, and a separate Expo build page. Keep these links private. If the sender or password is missing, the build still runs and the notification step warns that it skipped email. For a Gmail delivery error, use **Re-run failed jobs** to retry only the email.

### One-time setup

1. Wisp is linked to [@vikash0066/wisp-mobile](https://expo.dev/accounts/vikash0066/projects/wisp-mobile) through `app.config.js`. The workflow reads the same defaults. No GitHub project variables are required. From `mobile`, run `pnpm dlx eas-cli@28.5.0 project:info` to verify the link and `pnpm dlx eas-cli@28.5.0 credentials --platform android` to configure signing before the first unattended build.
2. Reuse the same signing key for upgrades. A new EAS key cannot update a differently signed install. Back up local tasks before switching installs. Register the EAS signing SHA-1 with the Android OAuth client for `app.wisp.planner`. Android preview version codes increment on EAS.
3. In **GitHub → Settings → Secrets and variables → Actions**, configure the following repository values. Keep secrets out of source files and logs.

| Kind | Name | Value |
| --- | --- | --- |
| Variable | `EAS_PROJECT_ID` | Optional override when targeting a different Expo project |
| Variable | `EXPO_OWNER` | Optional override for the default Expo owner `vikash0066` |
| Secret | `EXPO_TOKEN` | Expo token with access to build this project |
| Secret | `MAIL_USERNAME` | Optional override for the Borewise Gmail sender and default recipient |
| Secret | `MAIL_PASSWORD` | Gmail app password for the sender |
| Secret | `NOTIFY_EMAIL` | Optional comma-separated recipient addresses. A manual override takes precedence. |

The workflow uses the existing `EXPO_TOKEN` and `MAIL_PASSWORD` secrets. Without address overrides, it sends to the same Gmail account it authenticates with. `WISP_GOOGLE_DESKTOP_JSON` stays in the Windows pipeline. The mail job uses Gmail over TLS on port 465. Run `python -B -m unittest discover -s .github/mobile` from the repository root to test delivery with mocked SMTP.

Expo internal installation links normally work for anyone who has the URL. For private testing, disable **Unauthenticated access to internal builds** in Expo project settings and grant the recipient Expo access. See [Expo CI setup](https://docs.expo.dev/build/building-on-ci/) and [internal distribution](https://docs.expo.dev/build/internal-distribution/).

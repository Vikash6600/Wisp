# Wisp Mobile 0.1.1 QA

For Android testing, install **Wisp-Android-Preview.apk** over the matching development build. Keep the old install in place during the upgrade to retain local data. This is a debug-key-signed internal preview for ARM64 and x86_64, with the JavaScript bundle embedded. No development server is needed. Wisp-Android-Dev.apk is the separate Metro-dependent build. Both use the same app ID. Expo Go has separate storage.

## Results

- Android API 37 emulator, 360 × 800 logical pixels. Reproduced the stalled startup on the old origin check. Verified cold start after the fix, editor with Android keyboard, save and reopen, check-off, theme changes, status bar contrast, calendar swipes, list creation, archive and restore. Google Play Services opened and returned cleanly after cancellation.
- Installed the standalone APK over the development build. Verified package, signing certificate and ABIs, reopened with the saved Aurora theme and completed task, checked edge-to-edge rendering and opened Settings without the developer overlay.
- Headless Edge with a simulated native bridge, 320 × 568, 360 × 800, 393 × 852, 430 × 932 and 768 × 1024. Tested insets, normal and reduced motion, all 18 themes, theme reload, search completion, subtasks, after-midnight end times, Overview, long list and task titles, delete and undo, archive and restore, filters, month navigation, Cloud sync screen and day rollover.
- Four mobile tests cover command persistence, encrypted sync, the Drive adapter and editor invariants. Android and iOS JS exports and mobile TypeScript passed. The desktop suite passed 100 tests, Svelte diagnostics and production build. Gradle reported third-party deprecations and cross-drive copies.
- Outside this pass are physical devices, native iOS execution, successful Google consent and live Drive reads and writes. The automated sync checks use in-memory data and simulated transport.

## Files changed in this pass

- Native shell and configuration — `App.tsx`, `app.config.js`, `withWindowsPaths.js`, `drive.ts`, `package.json`, `pnpm-lock.yaml`.
- Interface and state — `ui/planner.js`, `ui/native.css`, `ui/account.js`, `ui/core.js`.
- Checks and documentation — `tests/layout.ts`, `tests/mobile.test.ts`, `README.md`, `QA.md`, `../MEMORY.md`.
- Local build outputs — `Wisp-Android-Preview.apk`, `Wisp-Android-Dev.apk`. Generated native projects, compiled bundles and APKs are ignored by Git.

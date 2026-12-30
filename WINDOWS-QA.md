# WeeklyTracker Windows QA report

## UI implemented

- Glass surfaces on picker menus in both landscape and solid palettes.
- Consistent chevrons with reduced-motion support and circular task completion controls.
- New Task has a separate scroll area, fixed actions and a close button. Clicking the backdrop dismisses it. Clicking the form or its scroll area leaves it open.

## Verified

| Check | Result |
| --- | --- |
| Svelte and TypeScript diagnostics | 0 errors and 0 warnings |
| Unit suite | 84 passed |
| Production frontend build | Passed with Vite bundle-size and mixed-import warnings |
| Edge regression | Theme selection and persistence, task creation, tag persistence and filtering, hover preview, drag, and planner sizing passed |
| Edge at 390 × 620 | New Task close and save controls remained visible. Backdrop dismissal discarded the draft |
| Google account unit coverage | Nine tests with simulated Google responses passed. Coverage includes identity-only sign-in, cancellation, account mismatch and sign-out |
| Sync engine unit coverage | Existing simulated two-device sync and delta tests passed |

## Native Windows and live Google

The repository now has a local build command, `pnpm build:desktop`, which invokes Tauri without producing installer bundles. The attempted run stopped at `cargo metadata` because Cargo was unavailable. WebView2 is present. Visual Studio Community is installed, and its signed installer was invoked to add the C++ desktop workload, but the workload was not detected afterward. Automatic approval review rejected the unsigned Rust bootstrapper.

Live OAuth and Drive sync remain untested. No desktop OAuth client is configured. Native setup and OAuth configuration are documented in [README.md](README.md). After installing the toolchain, use two isolated native test profiles with the same dedicated Google test account. Verify that sign-in alone leaves sync off, then enable Drive sync explicitly and check task creation, edits, tags, completion, changes made offline, and sign-out across both profiles.

## Standalone executable follow-up

Rust 1.101.0, MSVC 14.52, and Windows SDK 10.0.26100.0 were installed. The Visual Studio Installer returned 3010 for a pending restart, and the release build and launch succeeded in the current session.

`pnpm build:exe` produced `dist/WeeklyTracker.exe` (15,544,832 bytes). The packaged file opened a responding WeeklyTracker window and initialized SQLite under the separate `app.weeklytracker.desktop` identity. The standalone build has no upstream updater endpoint. Live Google testing still requires a configured OAuth client.

## Wisp and Weekly Planner separation

- Wisp exposes Themes, Account, and Google Drive sync. Search, AI, print, archives, other sync providers, and the broader settings remain in Weekly Planner. The ability to switch back to Wisp is retained.
- Svelte diagnostics and the 90-test suite passed. The production frontend build succeeded.
- Edge regression covered offline onboarding, Wisp account availability, Drive panel isolation, task and list creation, notes, subtasks, completion, tags and filters, theme persistence, narrow-screen task creation, drag and Undo, and shared tasks across workspace switching and reload.
- Automated account tests simulate Google OAuth. Live Google consent and a two-device Drive round trip require a test account and are tracked separately from browser and unit coverage.

The Google-configured release compiled and opened a responding Wisp window. An older tray instance initially locked the output file. Staging and launch succeeded after that instance closed. Build output and live Google verification are separate checks.

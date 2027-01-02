# MEMORY.md — Codebase Map & Implementation Notes

Quick reference for AI agents and developers on where features live and how non-obvious UI/runtime behaviors are built. Keep entries brief and accurate; update alongside code changes when relevant.

---

## 1. Where Things Live

| Area | Key Files | Notes |
| :--- | :--- | :--- |
| **App Shell & Navigation** | `src/routes/+page.svelte`, `src/lib/components/navigation/*`, `src/lib/components/onboarding/*`, `src/lib/domain/window-drag.ts` | `+page.svelte` handles lifecycle, shortcuts, and split resize; `TopNavbar.svelte` hosts the `⋯` menu (zoom, archive, print, shortcuts, quick guide, settings) and shares `PlannerMenuContent` & `SpaceMenuContent` with `MobileNavPill.svelte`; `OnboardingModal` (3-step first-run setup) and `InteractiveTour` (8-step spotlight quick guide) live in `onboarding/`; `ArchiveDialog` restores/deletes archived lists & spaces; `window-drag.ts` handles Mac overlay header dragging. |
| **Command Bus (Mutations)** | `src/lib/commands/index.ts` | Single entry point wrapping `db` repositories (`sqlite-repository.ts` in Tauri, `local-repository.ts` in browser). |
| **Database & Schema** | `src-tauri/migrations/001_initial.sql`, `src/lib/db/*` | SQLite tables: `spaces`, `lists`, `recurrence_rules`, `tasks`, `sync_oplog`, `app_meta`. Row interfaces and mappers live in `sqlite-mappers.ts`. Soft delete via `deleted_at`; overdue queries use `listOverdueTasks` SQL filtering. |
| **Planner State** | `src/lib/stores/planner.svelte.ts` | Loads spaces, lists, week tasks, linked tasks, overdue count, recurrence rules; maintains `$derived` O(1) lookup maps (`primaryTasksById`, `rootTasksByDay`, `rootTasksByList`, `subtasksByParent`, `mergedLinkedIndexes`); handles undo toasts (`deleteTask`, `clearList`, `deleteList`, `deleteSpace`, `deleteRecurringOccurrence`). |
| **UI Preferences State** | `src/lib/stores/ui.svelte.ts` | Persisted preferences (`uiStyle`, `compactTasks`, `compactBlocks`, `layoutMode`, `weekViewMode`, `mobileTab`, `boardColumnsMode/Count`, `activeSpaceId`, `zoomLevel`, theme/accent/weekdays/hours), reactive `todayKey` + `isMobile` (`max-width: 639px`), and backup import/export helpers. |
| **Planner View** | `src/lib/components/week/WeekPanel.svelte`, `WeekListView.svelte`, `WeekBlocksView.svelte`, `TimeBlockCard.svelte`, `DayHeaderTitle.svelte`, `WeekDatePicker.svelte`, `PrintPreviewDialog.svelte` | `WeekPanel` switches between `WeekListView` and `WeekBlocksView` (single-layout desktop/mobile rendering via `uiStore.isMobile` while keeping `isPrintMode` on desktop layout, drag/drop scheduling, top/bottom block resize via `TimeBlockCard`, unified today header pill via `DayHeaderTitle`); `PrintPreviewDialog` renders scaled A4/Letter previews. |
| **Boards View** | `src/lib/components/lists/ListsPanel.svelte` | Horizontal grid on Desktop (`boardColumnsMode`), vertical stack on Mobile, list drag-reorder, header `EllipsisVertical` `bits-ui` DropdownMenu (inline rename, clear list, delete list). |
| **Tasks & Details** | `src/lib/components/tasks/TaskItem.svelte`, `TaskDetailSheet.svelte`, `TaskInspectorPanels.svelte`, `TaskSubtasksSection.svelte`, `TaskLinkedSection.svelte`, `PaperLinesFiller.svelte`, `RecurringDeleteDialog.svelte` | Root task + compact hover card + untimed pill + solid clone drag ghost (`setDragImage`); `TaskDetailSheet` delegates contextual panels (`TaskInspectorPanels`), 1-level subtasks (`TaskSubtasksSection`, hidden on linked tasks unless subtasks already exist), and embedded linked list/board view (`TaskLinkedSection`); `PaperLinesFiller` renders Classic ruled lines. |
| **Events (`kind`)** | `src-tauri/migrations/002_task_kind.sql`, `003_recurrence_kind.sql`, `src/lib/domain/validation.ts`, `tasks/EventMarker.svelte`, `tasks/AddKindToggle.svelte`, `uiStore.addKind` | `tasks.kind` and `recurrence_rules.kind` are `'task'` (default) or `'event'`, immutable after creation. Events: no checkbox/completion, no subtasks, planner-only (`scheduled_date` required, never `list_id`), excluded from overdue/rollover/progress counts/postpone; they can recur, have time blocks, and link a list/board. Add inputs in `WeekListView`/`WeekBlocksView` switch kind via the toggle icon or `⌘E`/`Ctrl+E` (listed in `ShortcutsSection`). AI (`create_task.kind`) and local MCP (`mcp_server.rs`, `mcp-tools.ts`) support creating and querying events. |
| **Search & Settings** | `src/lib/components/search/SearchCommandDialog.svelte`, `src/lib/components/settings/SettingsSheet.svelte`, `src/lib/components/settings/sections/*`, `src/lib/components/ui/ConfirmDialog.svelte`, `src/lib/stores/updater.svelte.ts` | `⌘K`/`/` search dialog; `SettingsSheet` coordinates 9 self-contained section components (`GeneralSection`, `AppearanceSection`, `BehaviorSection`, `ShortcutsSection`, `SyncSection`, `AiSection` + `AiMcpTab`, `DataSection`, `PlusSection`, `AboutSection`) and shared `ConfirmDialog` for modal confirmations. `updaterStore` handles desktop-only Tauri auto-updates via GitHub Releases (`latest.json`). |
| **AI & Local MCP** | `src/lib/ai/*` (`client.ts`, `parser.ts`, `action-display.ts`, `context.ts`, `schedule-analysis.ts`, `memory.ts`, `executor.ts`, `mcp.svelte.ts`, `mcp-tools.ts`, `types.ts`), `src/lib/stores/ai.svelte.ts`, `src/lib/components/ai/AiAssistantDrawer.svelte`, `src-tauri/src/mcp_server.rs` | BYOK providers (`lmstudio`, `ollama`, `openai`, `gemini`, `anthropic`), modular parser/action-display/executor, deterministic schedule analysis & proposal simulator (`schedule-analysis.ts`), editable Markdown memory (`memory.ts`, persisted in `app_meta`), compact context queries (`compactForJson`, preloaded metadata), voice dictation, and Tauri local MCP HTTP server (default port `3847`, Bearer auth persisted in `app_data_dir/mcp-token` with live regeneration). |
| **Encrypted Sync** | `src/lib/sync/*`, `src/lib/stores/sync.svelte.ts`, `src-tauri/src/sync_fs.rs`, `src-tauri/src/sync_http.rs` | Delta files + compacted snapshots (`COMPACT_EVERY_DELTAS = 25`), optional PBKDF2 (`600_000` iter) + AES-GCM crypto, command-bus mutation listener, chunked `markSyncOpsSynced` (`200`), and adapters for Local Folder (`sync_fs.rs` scoped/canonicalized), WebDAV, and Google Drive (`sync_http.rs` shared `OnceLock<reqwest::Client>`). |
| **i18n** | `src/lib/i18n/store.svelte.ts`, `src/lib/i18n/index.ts`, `src/lib/i18n/locales/*.json` | Per-locale JSON dictionaries (`es.json`, `en.json`) with typed `TranslationKey` and English fallback. Visual style `paper` maps to **Papel / Paper** (default); `cards` maps to **Tarjetas / Cards**. |
| **Shared Styles & Utils** | `src/app.css`, `src/lib/utils.ts` | `--paper-line`, `.hover-scrollbar`, `.fade-bottom-overlay`, `scrollFade` Svelte action, `focusOnMount`, `cn`. |

---

## 2. Established UI & Platform Patterns

- **WebKit / Tauri Paper Lines**: Do NOT use `repeating-linear-gradient` for ruled lines in Classic (`paper`) mode — Mac WebKit drops 1px gradient lines during window resizing. Always render real DOM rows (`border-b border-(--paper-line)` with `h-8 sm:h-7` inside `flex-1 basis-0 min-h-0 overflow-hidden` on desktop `sm:block`).
- **Compact Hover Overlay Without Layout Shift**: In `TaskItem.svelte`, compact mode locks row height (`h-7` Classic / `h-6` Modern) and expands details inside an absolutely positioned hover card strictly bounded to **`inset-x-0 top-0 z-30`** (never negative `-inset-x-*`) paired with `overflow-x-hidden` on column scroll containers so no horizontal scrollbar appears.
- **Drag & Drop Ghost (`setDragImage`)**: In `TaskItem.svelte`, root tasks and untimed pills build a clean solid offscreen clone card on `dragstart` for `e.dataTransfer.setDragImage` so dragging compact/transparent items looks sharp across lists, days, and hourly blocks.
- **Task & List Drag Reordering**: Root tasks (`TaskItem.svelte` → `plannerStore.moveTaskRelativeTo`) split hover hit-zones into top/bottom edges (showing a `bg-primary` insertion line) vs middle zone (subtask nesting highlight); board lists (`ListsPanel.svelte`) split into left/right (or top/bottom on mobile) gap insertion lines instead of full-card borders.
- **Scroll-Safe Menus**: Use `bits-ui` `DropdownMenu` with `DropdownMenu.Portal`, `collisionPadding`, and `preventScroll={false}` (prevents `bits-ui` `useBodyScrollLock` from leaving `document.body.style.pointerEvents = "none"` when opening modals like `SettingsSheet` or under Windows WebView2 zoom) when menus live inside `overflow-x-auto` or `overflow-y-auto` containers, and guard `onCloseAutoFocus` if transitioning into an inline rename `<input>`.
- **Outside-Click Menus (`TopNavbar.svelte`, `MobileNavPill.svelte`)**: Custom top/bottom popovers dismiss via `onpointerdown` on `<svelte:window>` rather than `onclick` so synchronous DOM replacement (like opening inline forms) doesn't trigger false outside-click dismissal.
- **Focus Styling**: Use clean border shifts (`focus:border-foreground/45`, `focus-within:border-foreground/30`) with `outline-none` on text inputs, textareas, and selects instead of heavy outer `ring` shadows.
- **Today Header Pill**: Day headers use the shared `DayHeaderTitle.svelte` component highlighting today's date with a compact pill (`bg-primary text-primary-foreground`) without leading dots so day titles align evenly.
- **Checkbox Colors**: `Checkbox` supports `variant="circle"` and `color` — colored circles fill solidly when unchecked and show a crisp white check at reduced opacity when checked.
- **WKWebView Post-Drag Resize Handles**: In `TimeBlockCard.svelte` / `WeekBlocksView.svelte`, resize handles handle both `PointerEvent` and `MouseEvent` (`mousedown`/`mousemove`/`mouseup`, with `-webkit-user-drag: none` and `touch-none`), because macOS WKWebView can skip the first `pointerdown` after an HTML5 drag-and-drop session; `WeekBlocksView` tracks `resizeStartedByPointer` to avoid double-handling.
- **SQLite Connection Pool (`@tauri-apps/plugin-sql`)**: `@tauri-apps/plugin-sql` executes each JS `db.execute()`/`db.select()` on an arbitrary connection from `sqlx::SqlitePool`. Never issue manual `BEGIN`/`COMMIT`/`ROLLBACK` statements from JS across separate `db.execute()` calls (causes `SQLITE_BUSY` / `database is locked`); serialize multi-step writes with `SqliteRepository.withWriteLock` and pre-validate inputs before writing.
- **Strict Tauri CSP & External Theme Init**: `src-tauri/tauri.conf.json` enforces strict CSP (`script-src 'self'`), so initial theme setup lives in `static/theme-init.js` rather than an inline `<script>` in `src/app.html`.
- **Single-Layout Mounting & Nested Escape Modals**: Desktop vs Mobile shells mount conditionally via `uiStore.isMobile` (`+page.svelte`, `WeekBlocksView.svelte`). Nested confirmation dialogs (`ConfirmDialog.svelte`, `RecurringDeleteDialog.svelte`) use `role="alertdialog"`, `event.preventDefault()`, and `event.stopImmediatePropagation()` on `Escape` so parent sheets (`TaskDetailSheet`, `SettingsSheet`) stay open.
- **Mobile System Back Navigation (`src/lib/domain/back-navigation.ts`)**: `initBackNavigation()` in `+page.svelte` + `pushBackLayer()` in sheets, dialogs, drawers, and mobile popovers maintain a single `__wtdBackSentinel` `history.pushState` entry while any overlay is open, so Android `WryActivity` (`canGoBack()` → `goBack()` → `popstate`) dismisses the topmost overlay (or steps back through `TaskDetailSheet` sub-panels / `taskDetailHistory`) instead of closing the app.
- **Tests**: Run `pnpm test` (`Vitest` unit tests in `src/lib/**/*.test.ts`) and `cargo test --manifest-path src-tauri/Cargo.toml` for Rust security/HTTP/FS/MCP unit tests.

### Optional Google identity
- Desktop Actions builds pass the contents of the `WISP_GOOGLE_DESKTOP_JSON` secret as `WISP_RELEASE_GOOGLE_JSON` to `vite.config.ts`. Local `scripts/windows-release.mjs` uses `WISP_GOOGLE_DESKTOP_JSON` as a file path instead.

- `components/GoogleAccount.svelte` is shared by first-run onboarding and General settings. Desktop identity uses the existing system-browser PKCE loopback in `sync/google-drive-adapter.ts` and reads verified UserInfo. Local mode needs no OAuth configuration.
- `stores/sync.svelte.ts` remembers only the profile for identity-only login. The explicit Drive connection checks the Google subject against the profile and the persistent planner owner before starting a cycle. Sign-out clears Drive tokens and leaves planner data and the owner binding intact.

- **Drive restore**: `DriveActions.svelte` is shared by both planners. Drive consent and passphrase changes leave auto-sync off. `sync/restore.ts` stages the full snapshot and deltas before `commands.replacePlanner`. Migration 005 uses one SQLite trigger for atomic full replacement, sync cursors, and one local recovery image (including unsent operations). Keep the column mapping in sync with schema changes.

### Wisp interface

- The Wisp overview uses the owl W in `static/wisp/icon.svg` and the full inline wordmark in `static/wisp/index.html`. The top-left wordmark opens Tools. The owl W fades from foreground to theme accent with amber eyes and an orange beak. Light themes use darker features and pale pupils. The lettering, tick and bouncing dot follow the accent. `planner.js` calls `celebrateCompletion()` in `wordmark.js` only after a successful completion. Keep the native icons under `src-tauri/icons` in sync with the W.

- In the Wisp overview, `WispPlanner.svelte` keeps native controls above the iframe. Only `static/wisp/index.html`’s `main` scrolls vertically beneath the header and dock. Drag auto-scroll in `static/wisp/tasks.js` uses its bounds.

- `domain/wisp-themes.ts` holds the 18 palettes. `WispBackdrop.svelte` applies the selected palette to root CSS tokens and draws the optional landscape. Appearance settings keep Classic available.
- The top toolbar opens `QuickTaskDialog.svelte`. It creates scheduled tasks or list tasks through the existing planner actions and opens the existing details editor after saving.
- `WeekListView.svelte` supports per-column widths on desktop, Fit week, and an intrinsic-width Auto-fit mode. Mobile and print retain their existing layouts.

### Task tags and interaction

- Tags are optional task fields stored as JSON in SQLite migration 004 and as arrays in browser storage, backups, and task sync payloads. Tag edits flow through planner actions.
- `TagFilters.svelte` applies an any-match tag filter to the planner lists, time blocks, and board. `TaskTags.svelte` is shared by quick creation and task details.
- Desktop task rows start a pointer drag on the second mouse press. Touch uses the same drop logic after a long press. Escape and pointer cancellation discard the drop.

### Wisp default workspace

- `WispPlanner.svelte` hosts the same-origin `static/wisp/index.html` view to isolate the approved design's document styles, canvas and native dialogs. `connect.js` accepts snapshots from `stores/planner/wisp.ts` and delegates writes to the planner and command bus. Never load prototype sample data or a second task store.
- Settings → Advanced workspace restores the original navigation and full planner tools. The Wisp button returns to the new layout. Wisp opens tasks, recurring occurrences, events and linked items in its own editor. Advanced expands schedule fields inline. Delete confirms in the same editor and uses the Wisp Undo notification.

- `WispTools.svelte` hosts existing WeekPanel, ListsPanel, SpaceMenuContent and GoogleAccount views. `static/wisp/locale.js` translates fixed UI text only. Keep numeric day indexes stable when filtering visible weekdays so drag destinations and saved sizes remain correct.
- Local releases use `scripts/windows-release.mjs` with the portable config for both standalone and NSIS builds. Preserve the existing app identifier and SQLite filename when changing display branding. OAuth is optional and prompts the system browser to choose an account.

### Workspace boundaries

Wisp exposes theme, account and Google Drive sync controls. The workspace switch retains the existing weekly planner and its broader settings. Both surfaces use the same planner store. Wisp does not open the weekly planner settings from its iframe or keyboard shortcuts.

### Google consent and automatic sync

The Continue with Google button requests identity and Drive app-data access together. After consent, the sync store confirms the account matches any existing planner binding, then starts the first sync. Cancelling the app-side sign-in attempt ignores late OAuth responses. If a remote planner was encrypted, use the same passphrase in Google Drive sync settings before retrying.

Google Drive Auto-sync defaults on. The preference gates startup, focus, periodic pulls and debounced task mutations. Turning it off cancels scheduled work and leaves manual Sync now available.

### One-way Google Drive sync

Wisp Settings → Cloud sync → Advanced sync offers Upload changes and Download changes. Upload sends pending task deltas without reading or compacting cloud data. Download applies remote changes without uploading pending edits. Sync now and Auto-sync use both directions and retain snapshot compaction.
- `docs/prototype/mobile.html` is an isolated mobile design study with in-memory fixtures. It loads the Wisp wordmark script and a snapshot of the desktop theme painter in `mobile-palettes.js`.
- `mobile/` is the Expo app. `bundle.mjs` combines the prototype markup, CSS and palettes with `ui/planner.js`, the desktop wordmark and shared command/sync code. `ui/core.js` injects the local repository behind the command bus. `App.tsx` persists serialized planner state in SQLite and bridges native sign-in and Drive. Mobile pulls then appends deltas. Desktop owns compaction.
- On Windows, `mobile/withWindowsPaths.js` sets CMAKE_OBJECT_PATH_MAX=248 during Expo prebuild to keep generated Android codegen paths short enough for Ninja.
- Mobile WebView messages use either the exact HTTPS origin or its trailing-slash document URL. Keep those variants in `App.tsx`. The native container fills the screen. `ui/native.css` applies safe insets to controls and the visual viewport to keyboard-aware sheets. `pnpm run test:layout` in mobile uses a mock bridge, so also smoke-test native cold start and SQLite reopen.
- `.github/workflows/build-mobile.yml` filters main pushes and same-repository PRs by mobile and shared bundle inputs, tests the planner and runs EAS. `mobile/app.config.js` supplies the shared Expo project link for `@vikash0066/wisp-mobile`. `.github/mobile/delivery.py` validates the result and emails a direct APK button and Expo build page via Gmail in a separate retryable job. Keep the paths aligned with `mobile/bundle.mjs`. Configuration is in `mobile/README.md`.

<div align="center">
  <img src="./static/wisp/icon.svg" alt="Wisp Logo" width="104" height="104" />

  <h1>Wisp</h1>

  <p>
    <strong>A minimalist, local-first weekly planner and task manager designed for calm, focused work.</strong>
  </p>

  <p>
    <img src="https://img.shields.io/badge/version-3.0.0-18181b?style=flat-square" alt="Version 3.0.0" />
    <img src="https://img.shields.io/badge/Tauri-v2-24C8DB?style=flat-square&logo=tauri&logoColor=white" alt="Tauri v2" />
    <img src="https://img.shields.io/badge/Svelte-5-FF3E00?style=flat-square&logo=svelte&logoColor=white" alt="Svelte 5" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS v4" />
    <img src="https://img.shields.io/badge/SQLite-Local--First-003B57?style=flat-square&logo=sqlite&logoColor=white" alt="SQLite Local-First" />
    <img src="https://img.shields.io/badge/Platform-Desktop_%26_Mobile-3f3f46?style=flat-square" alt="Desktop and Mobile" />
  </p>

  <p>
    <a href="#key-features">Key Features</a> •
    <a href="#tech-stack">Tech Stack</a> •
    <a href="#getting-started">Getting Started</a> •
    <a href="./ARCHITECTURE.md">Architecture</a>
  </p>
</div>

<br />

<div align="center">
  <img src="weektodo-preview.webp" alt="WeekToDo v3 Weekly Planner Preview" width="100%" />
</div>

<br />

Wisp helps you organize your week and personal projects without clutter, mandatory accounts, or cloud lock-in. All tasks, lists, schedules, and recurring series live locally in **SQLite** on your device — fast offline, privacy-respecting, and adaptable to desktop and mobile from one unified codebase.

---

## Key Features

### Weekly Planning & Time Blocking
- **Planner List View**: Plan each day cleanly at a glance, check off root tasks and subtasks, reorder or drag items between days, and roll overdue tasks forward to **Today** in one click.
- **Time Blocks View**: Schedule focused blocks directly on an hourly grid (`00:00–24:00` or custom hours), drag tasks onto time slots, resize duration directly from top/bottom edges, and link focus blocks to an entire **List** or **Board** with a live progress counter.
- **Responsive Layout Modes**:
  - **Desktop**: Switch seamlessly between **Planner**, **Split** (Planner + Board side-by-side vertically with a resizable divider), and **Board**.
  - **Mobile**: One-handed layout with a floating pill switcher at the bottom, single-day time-block selector strip, and touch-friendly task drawers.

### Boards & Flexible Lists
- Group lists into optional **Boards** (Spaces) — keep a clean default **Principal** board or create dedicated boards for Work, Study, or Personal projects.
- Add, rename, clear (with undo), reorder via drag-and-drop, and delete lists from each column's menu.
- Customize how many board columns stay visible (`Match days` or `2–10` columns with smooth horizontal scrolling).
- **Single Source of Truth**: Moving tasks between a board list and a calendar day always *moves* the item rather than duplicating it.

### Adaptive Visual Styles & Personalization
- **Classic & Modern Visual Styles**:
  - **Classic**: Paper-inspired minimalist ruled layout on a clean canvas.
  - **Modern**: Elevated cards and structured surfaces.
- **Compact Tasks Mode**: Show tasks on a single crisp line with ellipsis and reveal full details on hover without shifting surrounding items.
- **Full Theme & Calendar Controls**: Light & Dark mode, accent color presets, configurable week start (Monday/Sunday), hide weekends or toggle individual weekdays, `12h`/`24h` time format, and English/Spanish UI.

### Deep Task Details & Productivity Tools
- **Subtasks & Notes**: Built-in 1-level subtask checklists, color tags, and rich notes inside a streamlined detail sheet.
- **Recurring Tasks (RRULE)**: Daily, weekly, monthly, or custom schedules with per-occurrence completion/skipping and flexible *This day / This & future / Entire series* editing.
- **Reminders & Startup Summary**: Native desktop notifications for scheduled reminders and optional daily task summary on launch.
- **Instant Search (`⌘K` / `/`)**: Search across tasks, subtasks, notes, lists, and recurring series with status filters.
- **Full Local Backup**: Export and restore complete JSON backups (including tasks, lists, boards, recurrences, and UI preferences).

### Optional Private AI Assistant & MCP Server
- **Built-in AI Drawer (`⌘J`)**: Plan your week, break down goals into lists/subtasks, reschedule tasks, or ask questions about your workload using natural language and optional voice dictation.
- **Bring Your Own Model (BYOK)**: Works with local runtimes (**LM Studio**, **Ollama**) as well as **OpenAI / Compatible**, **Google Gemini**, and **Anthropic Claude**.
- **Built-in Local MCP Server (Desktop)**: Expose WeekToDo planner tools locally (default port `3847`) so external AI agents and desktop clients can query and organize your planner cleanly.

### End-to-End Encrypted Multi-Device Sync
- Keep devices in sync **using storage you control** — no WeekToDo account required:
  - **Local Folder** (sync via iCloud Drive, Dropbox, Syncthing, Nextcloud folder, etc.)
  - **WebDAV** (Nextcloud, self-hosted servers)
  - **Google Drive**
- Delta oplog + periodic compacted snapshots protected by optional passphrase encryption.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | [Svelte 5](https://svelte.dev/) (Runes) + [SvelteKit](https://kit.svelte.dev/) (static SPA) |
| **Styling & UI** | [Tailwind CSS v4](https://tailwindcss.com/) + [bits-ui](https://bits-ui.com/) (`shadcn-svelte` style primitives) + Lucide icons |
| **Desktop & Mobile** | [Tauri v2](https://v2.tauri.app/) (Rust) |
| **Persistence** | Local **SQLite** via `@tauri-apps/plugin-sql` (with `localStorage` fallback for browser preview) |

---

## Expo mobile app

See [mobile/README.md](mobile/README.md) for phone testing, native Google sign-in and Drive sync. After installing the root dependencies, run `cd mobile`, `pnpm install` and `pnpm start` for the offline Expo Go planner. Google sign-in needs a native build.

## Getting Started

### Prerequisites

- **Node.js 22+** and **`pnpm`**
- **Rust & Cargo** (`rustup`) for building and running the native Tauri v2 runtime

Wisp builds on WeekToDo v3. Wisp opens in Overview with the week and task lists together. Use Settings → Advanced workspace for time blocks, spaces, and board tools. Select Wisp in the toolbar to return. Both views use the same planner data.

### Commands

```bash
# Install dependencies

pnpm install

# Run SvelteKit sync & TypeScript / Svelte diagnostics
pnpm check

# Run unit tests
pnpm test

# Run frontend-only dev server (with localStorage fallback)
pnpm dev

# Build static production frontend bundle
pnpm build

# Run the native Tauri v2 desktop app in development
pnpm tauri dev
```

---
### Optional Google account on desktop

Choose **Continue offline** on first launch to use the planner without an account. Existing users can use **Settings → General → Account**. Google sign-in opens the system browser and remembers the verified email and Google account ID locally. The Google button also requests Drive permission and waits for a sync choice. This is a personal planner, not an access lock for shared computers.

To ship Google sign-in, configure an OAuth consent screen in your own Google Cloud project, enable the Google Drive API and create a **Desktop app** OAuth client. Add your test accounts while the consent screen is in testing. Set `VITE_GOOGLE_OAUTH_CLIENT_ID` and, if required by the desktop client, `VITE_GOOGLE_OAUTH_CLIENT_SECRET` in an untracked `.env.local`. Restart `pnpm tauri dev` or rebuild. Vite values are visible in distributed clients. Never use a confidential web application secret. See [Google desktop OAuth](https://developers.google.com/identity/protocols/oauth2/native-app).

Continue with Google requests identity and the Drive app-data folder permission together. Use Google Drive sync settings to pause, resume, or sync manually. Use the same encryption passphrase on each device if enabled. Reuse the same Google project across builds to keep access to the same private folder. The first verified Drive connection binds this planner to the Google subject ID. Use a separate OS profile for a different personal planner.

In Google Drive sync, choose **Sync both ways**, **Upload only** or **Download only**. Download merges newer records and keeps local-only items. Enabling auto-sync starts two-way sync. Connecting, reconnecting, updating the passphrase, choosing one direction or restoring leaves auto-sync off.

**Advanced sync → Restore from cloud** replaces the entire planner and pending edits after confirmation. It requires a full snapshot and replays available changes, including this device’s uploads. A missing or empty snapshot without active data cannot wipe the planner. **Restore local backup** swaps back the previous planner and pending edits. Each replacement keeps one local recovery copy in the database. Neither restore uploads anything.

Signing out removes the local account and Google tokens and stops Drive sync. It keeps the local tasks, remote files and Drive owner binding. It does not revoke Google's grant or stop other sync providers. The existing sync implementation stores Drive credentials and any remembered sync passphrase in the app's local webview storage. Protect the OS profile. Browser preview and mobile continue to work locally without desktop OAuth.

### Local Windows release

Run `pnpm build:windows` to create the portable app, a per-user installer, and SHA-256 checksums under `dist`. Run `pnpm build:exe` for only the portable app. Quit Wisp from the tray before replacing an open executable. These commands disable updater artifacts and the upstream update feed. They neither publish nor sign releases.

The Windows build script looks for the compiler in `%LOCALAPPDATA%\Wisp\Rust-1.101.0\bin`, then falls back to Cargo on PATH. It uses the existing app identifier and database, so the earlier WeeklyTracker and Wisp share data. Keep only one running at a time.

For GitHub Actions, add a repository secret named `WISP_GOOGLE_DESKTOP_JSON` containing the **full JSON contents** downloaded for a Google Desktop OAuth client. Both Windows executable builds and tagged desktop releases require the installed client ID and secret. These two values are visible in the distributed app. Never use a web client or service account. To set the secret from PowerShell, run `Get-Content -Raw -LiteralPath 'C:\path\desktop.json' | gh secret set WISP_GOOGLE_DESKTOP_JSON` from the repository.

For local Windows builds, set the environment variable `WISP_GOOGLE_DESKTOP_JSON` to the **absolute file path** outside the repository before running the build. Local builds without credentials support offline use.

Open the Wisp menu for search, AI, time blocks, board management, backup and restore under Data, archive, and print. The toolbar in the advanced workspace returns to Wisp.

### Windows native build for local QA

Install the MSVC C++ desktop workload and a Windows SDK through Visual Studio Installer, then install the official Rust stable MSVC toolchain. Windows also needs WebView2. Use the [Tauri prerequisites guide](https://v2.tauri.app/start/prerequisites/).

Run `pnpm build:desktop` for an unpackaged executable in `src-tauri/target/release`. This build does not require updater signing keys. Configure the Desktop OAuth client in `.env.local` before building for live Google testing. Use two separate test profiles and a dedicated Google test account to verify that Google consent leaves auto-sync off and that tasks, notes, tags, and completion changes round-trip after enabling sync on both devices.

### Single Windows executable

Run `pnpm build:exe` on Windows with Rust, the MSVC C++ workload, and a Windows SDK installed. After the native release build succeeds, the command copies the executable to `dist/Wisp.exe`. Distribute that file. It includes the frontend assets and stores planner data in the Windows user profile. The target PC needs the Microsoft Edge WebView2 Runtime. Configure the Desktop OAuth client before building if the executable should offer Google sign-in.

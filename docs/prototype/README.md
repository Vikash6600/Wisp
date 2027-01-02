# Wisp prototype

Open [index.html](index.html) in a browser to review the approved interactive design. It runs independently of the Svelte and Tauri application and uses separate browser storage with sample data.

The prototype is the design reference. See the root README for the actual app and WINDOWS-QA.md for build and verification notes.

## Mobile study

Open [mobile.html](mobile.html) directly. Swipe through days in Week or through weeks in Overview. Tap the date for the calendar, the half-filled circle for themes, or the animated W for more options. Tap a task to schedule it, move it to a list or edit subtasks. Tap a list name to archive or rename it.

The prototype uses in-memory sample data. Reloading resets everything. Account and Cloud sync are informational previews. The W uses the desktop wordmark script. `mobile-palettes.js` contains the drawing and palette definitions from `static/wisp/themes.js` without its desktop settings and persistence code.

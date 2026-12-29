# Changelog

All notable changes to **dsh-token-ledger** are recorded here.

## 1.5.0 · 2026-12-29

- Added a plugin-owned persistent history ledger at `<DSH_HOME>/token-ledger/history.json`. Total spend, token totals, calls, the 14-day trend, model breakdown, and workspace/session lists are now computed from this ledger instead of directly from the currently readable DSH logs.
- Deleting a session in DSH (including with session-manager) now marks its history entry as source-deleted and preserves its cost, tokens, calls, title, and workspace name in all totals and trends. Archived sessions continue to count as present.
- Added the **History** page to the full ledger, with records grouped by whether their DSH source still exists, plus workspace name, session name, last activity, calls, tokens, cost, and a two-step delete confirmation.
- Added owner-only `POST /token-ledger/api/history/delete` with strict `sessionId` validation and body-size limits. Deleting a record removes it from totals and writes a tombstone so an existing or reappearing DSH log cannot silently re-import it.
- History writes are change-driven and atomic via temporary files. A corrupt ledger is backed up as `history.json.corrupt-<timestamp>` and rebuilt from readable logs with a visible warning; a temporarily unreadable log is not mistaken for a deleted source, and saved workspace names survive removal of the DSH workspace registry.
- Published under the scoped npm name `@fishtofish/dsh-token-ledger` because npm rejects the unscoped `dsh-token-ledger` as too similar to the existing `dsh-tokenledger`. The Cordis patch module name, client module registration id, install docs, and market metadata now use the scoped name.
- Expanded tests to 35 cases covering history persistence, metadata updates, DSH source deletion, plugin-side deletion and tombstones, corrupt-file recovery, stale-log preservation, the new Host API, repository release materials, and scoped package/client identity consistency.
- Verified compatibility with DSH `0.4.0-rc.2` (2026-12-30): the plugin loads as active, the sidebar entry, main ledger panel and Session panel section are registered, the Host API is served, and a live snapshot reads the current DSH `session.v4.jsonl.zstd` logs without warnings; 35/35 tests pass. `engines.dsh` remains `^0.4.0-rc.1`.

## 1.4.0 · 2026-12-28

- Reorganized the Session panel section around a **macro → micro** hierarchy: **All time total** is now the featured top card, followed by **Today, all chats**, then **This chat**.
- Expanded the all-time card with four key metrics: total tokens, model calls, cache hit rate, and cache savings, plus the covered workspace and conversation counts.
- Added a compact two-line breakdown for today (tokens and calls) and this chat (tokens, calls, and cache savings), and shortened detail copy so it fits the 300 px panel width.
- Updated Chinese/English labels, README, release tests, and version metadata for the richer layout.

## 1.3.0 · 2026-12-28

- Added a **Token ledger** section to the Session panel (the floating panel beside Chat that already lists Environment, Subagents, and Computer use). It shows this chat’s estimated spend, token detail with cache savings, today’s total across all chats, and all-time cumulative spend.
- Added quick links inside the section: **Open full ledger** switches to the full Token ledger page, and **Hide this section** turns the section off immediately.
- Added a user preference, **Show in session panel**, in the main ledger header. It defaults to on, can be toggled off/on at any time, and persists on the Host in `<DSH_HOME>/token-ledger/preferences.json`, so it survives DSH restart and local port changes.
- Added owner-only `GET/POST /token-ledger/api/preferences` with strict boolean validation, 4 KB body cap, atomic file writes, and error handling on both sides. The section only polls usage while enabled.
- Added Chinese and English copy for the preference and section, plus tests for preference persistence, corrupted files, HTTP validation, authorization, and release resources.

## 1.2.0 · 2026-12-28

- Prepared the package for public release: removed the private flag, added keywords, author, `publishConfig`, and made `npm pack` / `npm publish` run the test suite through `prepack`.
- Added a localized plugin-detail illustration (`docs/preview.svg`) and English/Chinese detail documents.
- Added release-manifest regression tests covering exports, packed resources, locale metadata, detail images, and changelog/version consistency.
- Documented the release checklist, compatibility range, and maintenance points in the README.
- Rechecked the live DSH `0.4.0-rc.1` page in the running desktop app: sidebar entry, Chinese dashboard, live synced cost, category breakdown, separated savings reference, 14-day chart, workspace/chat ledger, and official pricing card all render in the main panel.

## 1.1.0 · 2026-12-28

- Added DSH `0.4.0-rc.1` compatibility (`engines.dsh: ^0.4.0-rc.1`).
- Migrated the read-only workspace index reader to the DSH 0.4 v3 storage layout (`defaultEnvironmentId` + `environments.resources`), while retaining v2 `path` support for old files.
- Added regression tests for v3 and legacy v2 workspace storage.

## 1.0.0 · 2026-12-27

- First working release: global Token ledger page and owner-only local JSON API.
- Scans every local session log (assistant messages and context compaction), groups usage by workspace and conversation, and excludes inherited fork prefixes.
- Prices DeepSeek official models in CNY with Beijing-time off-peak/peak windows, Chinese public-holiday calendar, Flash/Pro rates, cache savings, and off-peak savings kept separate from actual estimated spend.
- Includes range filters, accessible 14-day chart selection, workspace/chat drill-down, stale-file and unreadable-file diagnostics, Chinese/English UI, and original icon.

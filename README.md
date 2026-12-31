# session-archive-manager

Manage archived sessions from DeepSeek Harness Settings: view, unarchive, delete, batch delete, or delete all — and keep archived sessions out of the sidebar while you manage them.

> 中文：[README.zh.md](README.zh.md)

## Features

- **View** every archived session in Settings — title, workspace, working directory, and last-updated time — even though the harness hides archived sessions from every grouping surface.
- **Unarchive** one session or a selection: each reappears in its retained workspace accounting slot.
- **Delete** one session, **delete a selection**, or **delete all** archived sessions at once, each with an inline confirmation.
- **Grouped view**: rows are grouped by workspace in registry order (ungrouped last), with per-group counts, running/blank badges, and a select-all checkbox with a partial-selection state.
- **Keep archived sessions out of the sidebar (default on)**: the plugin pins the sidebar's built-in archived filter to “Hide archived”, so the “filter archived sessions” archive toast and the “All conversations (show archived)” / “Archived only” view options cannot reveal archived rows in the left sidebar. Uncheck **Hide archived sessions in the sidebar** on the settings page to restore DSH's built-in filtering.
- **Live refresh**: the list follows the host's archive set and session summaries while the page is open; actions reflect immediately through the runtime stores.
- **Localized failures**: Host refusals are mapped to stable codes and shown as actionable Chinese/English messages instead of raw diagnostics.
- **Capability gate**: on a harness without the core unarchive API the page degrades to a read-only list with a clear upgrade notice instead of broken buttons.

## How it works

The plugin has two small halves:

- **Browser half** — a `settings.section` page registered on the Settings nav. It derives rows by cross-referencing the live `workspaces.list` archive set with `sessions.list` summaries. Unarchive rides the core `workspaces.unarchiveSession` Remote. It also keeps the Sidebar out of the archived view: the browser half reads ui-workspace's shared view-store handle from its public slot store seat, registers an invisible guard in `shell.overlay` bound to that same store, and resets any `show`/`only` archived filter back to `default` (“Hide archived”) before paint while the preference is enabled. The preference lives in `localStorage` under `dsh-session-archive-manager.hideArchivedInSidebar` and defaults to on.
- **Host half** — DSH 0.4 ships `workspaceRegistry.deleteSession` on the Host but exposes no Client Remote for it. The plugin registers a tiny `TypertRemoteService` (`sessionArchive`) whose `deleteSession(sessionId)` method delegates to that registry call and maps business refusals to `session-archive/*` Remote error codes. The browser calls it over the existing Connection `/api` channel: no core patch, no harness fork, and no new HTTP surface.

Nothing polls. The page follows the runtime's Snapshot stores and the Host Gateway's access control; non-owner peers are denied by default.

## Screenshot

![Archived Sessions settings page](assets/settings-en-full.png)

The **Archived Sessions** entry sits in Settings after **Plugins**. Batch actions — unarchive, delete selected, delete all — live in the toolbar above the list.

## Requirements

- DeepSeek Harness **`^0.4.0-rc.2`** (declared in `engines.dsh`). Earlier releases do not expose the Client-side unarchive API or the Host `workspaceRegistry.deleteSession` this plugin builds on.
- No core patch, no separate harness checkout, and no fork required.

## Install

The repository ships the prebuilt host entry and browser bundle in `lib/` (committed), so consumers never build.

### From npm

```sh
pnpm dsh plugin add --profile <profile> @suninx/session-archive-manager
```

Use `desktop` for the Desktop profile or `web` for a browser profile. In the Desktop app you can also enter `@suninx/session-archive-manager` into **Plugins → Add plugin** (or install it with the `plugin_manager` tool). The manual equivalent is adding the package to the profile's `package.json`:

```json
"dependencies": {
  "@suninx/session-archive-manager": "^0.2.1"
}
```

```json
"dsh": {
  "profile": {
    "bundles": ["@deepseek-ai/dsh-base", "@deepseek-ai/dsh-web-app", "@suninx/session-archive-manager"]
  }
}
```

then `pnpm install` inside the profile directory.

### From a local clone

```sh
git clone https://github.com/my-dsh-plugin/session-archive-manager.git
pnpm dsh plugin add --profile <profile> /path/to/session-archive-manager
```

Use `desktop` for the Desktop profile or `web` for a browser profile. `dsh plugin add` adds the dependency and reconciles the `dsh.profile.bundles` layer list. The manual equivalent is adding the package to the profile's `package.json`:

```json
"dependencies": {
  "@suninx/session-archive-manager": "link:/path/to/session-archive-manager"
}
```

```json
"dsh": {
  "profile": {
    "bundles": ["@deepseek-ai/dsh-base", "@deepseek-ai/dsh-web-app", "@suninx/session-archive-manager"]
  }
}
```

then `pnpm install` inside the profile directory.

### From the Desktop app

Open **Plugins → Add plugin** and enter `@suninx/session-archive-manager`, pick the local `session-archive-manager` directory, or install it into the active profile with the `plugin_manager` tool; then enable its row. With HMR the host half and the browser bundle activate without a full restart; reload the page if your build has HMR disabled.

### Verify

Open **Settings → Archived Sessions**. If the entry is missing entirely, check that the bundle is listed and its row is enabled in **Plugins**. If the page shows the read-only notice, the running harness is older than the required `workspace.unarchiveSession` API.

## Development

Build the plugin itself (consumers never build). Node 22.19+ is enough for the build; the running harness supplies its own runtime.

```sh
pnpm install
pnpm typecheck   # tsc over the Host program and the Client program
pnpm test        # vitest: controller, Host Remote marker, error mapping
pnpm build       # esbuild → lib/index.js + lib/client.js
pnpm check       # typecheck + build + test
```

The build is self-contained (esbuild, no sibling harness checkout). The browser bundle is emitted in the current DSH client-module format: a `window.__ModuleLoader__.load({ id, factory, meta })` registration whose deferred `meta()` publishes the CSS module text, so the renderer installs and removes the page's styles with the plugin's lifetime.

After a build, commit `lib/` so consumers keep getting the prebuilt artifacts (a `git pull` is all a link-installed profile needs to pick up a change).

## Known limitations

- Permanent deletion goes through the Host registry's own delete flow: it stops the session's live work before removing stored history, so a busy session can briefly fail with `session-archive/delete-busy`; retry after a moment.
- Deleting a session also deletes its subagent and side-conversation descendants (the registry's deletion set). A subagent cannot be deleted on its own.
- Attachments written by a deleted session are not garbage-collected; they remain in the attachment store.
- A stale archived id whose session no longer exists stays listed as “(session no longer exists)”. Deleting it fails with `session-archive/session-not-found`; **Unarchive** removes it from the archive set.
- The Host half is a third-party Typert Remote served through the Gateway's source (SRC) mode, because this package carries no generated Typert artifact; its single parameter is the plain `sessionId` identifier, which SRC validates as JSON.
- While **Hide archived sessions in the sidebar** is on, the built-in “filter archived sessions” toast action and the “All conversations (show archived)” / “Archived only” view options are immediately reverted to “Hide archived”; the archived sessions remain available on this Settings page. The guard depends on ui-workspace's view store slot seat (`archivedFilter`, `setArchivedFilter`) as shipped in DSH 0.4.0-rc.2 — if a future release renames that state, the guard stops applying and DSH's built-in filter behavior returns.

## License

Apache-2.0

/**
 * session-archive-manager settings page, browser half. Registers one section
 * in the Settings nav (right after General), bound to the runtime's live
 * workspaces/sessions stores. Unarchive rides the built-in
 * `workspaces.unarchiveSession`; permanent deletion calls the plugin's own
 * Host Remote `sessionArchive/deleteSession` over the Connection RPC face.
 *
 * @module dsh-session-archive-manager/client
 */

// Type-only: the ctx.locale Context merge.
import type {} from '@deepseek-ai/dsh-client-locale/client'
// Type-only: the ctx.slots Context merge.
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
// Type-only: the settings.section SlotMap entry.
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
// Type-only: the ctx.connection Context merge.
import type {} from '@deepseek-ai/dsh-client-connection/client'
// Type-only: the sidebar.workspaces SlotMap entry and its shared view store seat.
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
// Type-only: the shell.overlay SlotMap entry the Sidebar guard mounts through.
import type {} from '@deepseek-ai/dsh-client-ui-layout/client'
// Type-only: the ctx.workspaces Context merge.
import type {} from '@deepseek-ai/dsh-api-workspace-controller/client'
// Type-only: the ctx.sessions Context merge.
import type {} from '@deepseek-ai/dsh-api-session-controller/client'
import type { Context as ClientContext } from '@deepseek-ai/cordis'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import { ArchiveManagerSection } from './section.tsx'
import type { ArchiveManagerSectionFace } from './section.tsx'
import { ArchivedFilterGuard } from './filter-guard.tsx'
import type { WorkspaceViewStoreHandleLike } from './filter-guard.tsx'
import { createArchiveSource, deleteSessionThrough, runActions } from './section-controller.ts'
import { en, zh } from './locales.ts'
import type { Dictionary } from './locales.ts'

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    /** The archived-sessions settings page copy. */
    'session-archive-manager': Dictionary
  }
}

/** Locale dictionary namespace owned by this section. */
const NS = 'session-archive-manager'

/** Required services (cordis fiber inject). */
export const inject = ['slots', 'locale', 'workspaces', 'sessions', 'connection']

export type { ArchiveManagerSectionFace, ArchiveManagerSectionProps } from './section.tsx'

/** Whether a slot entry's store declaration is a shared store handle. */
function isViewStoreHandle(value: unknown): value is WorkspaceViewStoreHandleLike {
  return typeof value === 'object' && value !== null
    && typeof (value as { create?: unknown }).create === 'function'
}

/**
 * Mount the archived-sessions settings section.
 * @param ctx - the browser plugin context.
 */
export function apply(ctx: ClientContext): void {
  const t = ctx.locale.bind(NS)
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'session-archive-manager: section dictionaries')

  // Capability gate: unarchiving uses the shipped workspaces service, so a
  // host without `unarchiveSession` degrades to a read-only list and an
  // upgrade notice instead of failing buttons.
  const capable = typeof ctx.workspaces.unarchiveSession === 'function'

  // The derived rows source: rebuilt on every change of either live feed,
  // disposed with this plugin's fiber.
  const source = createArchiveSource(ctx.workspaces.list, ctx.sessions.list)
  ctx.effect(() => () => source.dispose(), 'session-archive-manager: rows subscription')

  // Keep archived sessions out of the left Sidebar while the preference is on.
  // ui-workspace owns the persisted view store; binding the same shared store
  // handle through its public slot store seat lets the guard pull a
  // show/only archived filter back to "Hide archived" before paint.
  ctx.effect(() => {
    let disposeGuard: (() => void) | undefined
    let installedHandle: WorkspaceViewStoreHandleLike | undefined
    let disposed = false
    const tryInstall = (): void => {
      if (disposed) return
      const entry = ctx.slots.entriesOfSlot('sidebar.workspaces').find(candidate =>
        typeof candidate.store !== 'function' && isViewStoreHandle(candidate.store))
      if (entry === undefined || typeof entry.store === 'function' || !isViewStoreHandle(entry.store)) return
      const handle = entry.store
      if (installedHandle === handle) return
      // ui-workspace re-registering with a fresh store (HMR or re-enable)
      // receives a new guard bound to that instance.
      disposeGuard?.()
      installedHandle = handle
      disposeGuard = ctx.slots.inject('shell.overlay', () => ctx.slots.register({
        name: 'shell.overlay',
        id: 'session-archive-manager.archived-filter-guard',
        order: 1000,
        store: handle,
      }, ArchivedFilterGuard))
    }
    tryInstall()
    const offSidebar = ctx.slots.subscribe('sidebar.workspaces', tryInstall)
    return () => {
      disposed = true
      offSidebar()
      disposeGuard?.()
    }
  }, 'session-archive-manager: hide archived sessions in the sidebar')

  ctx.slots.inject('settings.section', () => ctx.slots.register({
    name: 'settings.section',
    // Settings ships General (0), Models (10) and Plugins (15); sit after them.
    id: 'session-archive-manager',
    order: 16,
    label: () => t('nav'),
    locale: NS,
    inject: (): ArchiveManagerSectionFace => ({
      capable,
      hooks: {
        archivedRows: source.source,
      },
      actions: {
        unarchive: (sessionIds: readonly SessionId[]) =>
          runActions(sessionIds, sessionId => ctx.workspaces.unarchiveSession(sessionId)),
        remove: async (sessionIds: readonly SessionId[]) => {
          const result = await runActions(sessionIds, sessionId => deleteSessionThrough(ctx.connection.rpc, sessionId))
          // The Host also announces each gone id on api-session/removed; a
          // baseline refresh here is the fallback that keeps this page's
          // session list authoritative after a partially successful batch.
          if (result.failed.length < sessionIds.length) {
            await ctx.sessions.refresh().catch(() => {})
          }
          return result
        },
      },
    }),
  }, ArchiveManagerSection))
}

/**
 * Invisible Sidebar guard bound to the `dsh-client-ui-workspace` view store.
 *
 * The Sidebar's archived filter lives in that plugin's persisted view store.
 * Binding the same shared store handle gives this component the bound
 * `useStore` selector and the declared `actions`, so it can pull a
 * `show`/`only` filter back to `default` before paint while the user's
 * "hide archived in the Sidebar" preference is enabled.
 *
 * @module dsh-session-archive-manager/client/filter-guard
 */

import { useLayoutEffect, useSyncExternalStore } from 'react'
import type { StoreHandle } from '@deepseek-ai/dsh-client-store'
import type { PropsStore } from '@deepseek-ai/dsh-client-ui-slots/client'
import {
  shouldResetArchivedFilter,
  sidebarHidePreference,
  type ArchivedFilter,
} from './sidebar-hide.ts'

/** The subset of the workspace view state this guard reads. */
export interface WorkspaceViewStateLike {
  archivedFilter?: ArchivedFilter
}

/** The workspace view store's write set this guard needs. */
export type WorkspaceViewActionsLike = {
  setArchivedFilter: (draft: WorkspaceViewStateLike, filter: ArchivedFilter) => void
}

/** Local mirror of the workspace view store handle shape (the handle itself stays owned by ui-workspace). */
export type WorkspaceViewStoreHandleLike = StoreHandle<WorkspaceViewStateLike, WorkspaceViewActionsLike>

/** Props the store seat binds for the guard: a selector hook over the shared view store and its baked actions. */
export type ArchivedFilterGuardProps = PropsStore<WorkspaceViewStoreHandleLike>

/**
 * Pin the Sidebar archived filter to "Hide archived" while the preference is on.
 * Renders nothing; its only effect is the corrective store action before paint.
 * @param props - bound view-store selector hook and actions.
 * @returns null.
 */
export function ArchivedFilterGuard({ useStore, actions }: ArchivedFilterGuardProps): null {
  const filter = useStore(state => state.archivedFilter ?? 'default')
  const hide = useSyncExternalStore(sidebarHidePreference.subscribe, sidebarHidePreference.getSnapshot)
  useLayoutEffect(() => {
    if (shouldResetArchivedFilter(hide, filter)) actions.setArchivedFilter('default')
  }, [hide, filter, actions])
  return null
}

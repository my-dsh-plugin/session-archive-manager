/**
 * Browser preference for keeping archived sessions out of the left Sidebar.
 *
 * When enabled (the default), the plugin pins the Sidebar's archived filter to
 * `default` ("Hide archived") through the shared view store, so neither the
 * built-in "filter archived sessions" toast action nor the "All conversations
 * (show archived)" / "Archived only" view options reveal archived rows there.
 * Unchecking the preference restores DSH's built-in filtering untouched.
 *
 * @module dsh-session-archive-manager/client/sidebar-hide
 */

/** localStorage key of the plugin preference; absent means enabled. */
export const SIDEBAR_HIDE_STORAGE_KEY = 'dsh-session-archive-manager.hideArchivedInSidebar'

/** Archived-row filter values of the Sidebar's view store. */
export type ArchivedFilter = 'default' | 'show' | 'only'

/**
 * Whether a Sidebar archived filter must be pulled back to `default`.
 * @param hide - the plugin preference is enabled.
 * @param filter - the filter currently held by the Sidebar view store.
 * @returns true when the plugin should reset the filter.
 */
export function shouldResetArchivedFilter(hide: boolean, filter: ArchivedFilter): boolean {
  return hide && filter !== 'default'
}

/** Whether the preference is enabled, read safely outside a browser. */
function initialHide(): boolean {
  if (typeof localStorage === 'undefined') return true
  try {
    return localStorage.getItem(SIDEBAR_HIDE_STORAGE_KEY) !== 'false'
  } catch {
    return true
  }
}

let hideInSidebar = initialHide()
const listeners = new Set<() => void>()

/** Tiny observable preference consumed by the Settings section and the Sidebar guard. */
export const sidebarHidePreference = {
  /** Read the current preference (stable boolean snapshot). */
  getSnapshot: (): boolean => hideInSidebar,
  /**
   * Observe preference changes.
   * @param listener - called after each change.
   * @returns unsubscribe.
   */
  subscribe: (listener: () => void): (() => void) => {
    listeners.add(listener)
    return () => { listeners.delete(listener) }
  },
  /**
   * Persist and publish a new preference value.
   * @param next - whether archived sessions stay hidden in the Sidebar.
   */
  set: (next: boolean): void => {
    if (next === hideInSidebar) return
    hideInSidebar = next
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(SIDEBAR_HIDE_STORAGE_KEY, String(next))
      } catch {
        // Storage failures keep the in-memory preference for this page.
      }
    }
    for (const listener of [...listeners]) listener()
  },
}

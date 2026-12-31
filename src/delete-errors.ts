/**
 * Host-side failure mapping for permanent Session deletion.
 *
 * DSH 0.4 exposes `ctx.workspaceRegistry.deleteSession(sessionId)` only to the
 * Host; this plugin re-exports it to its own browser half as the
 * `sessionArchive/deleteSession` Remote. Business refusals keep a stable code
 * so the page can localize them instead of showing raw diagnostics.
 *
 * @module dsh-session-archive-manager/delete-errors
 */

import { RemoteError } from '@deepseek-ai/dsh-typert-protocol'
import type { SessionId } from '@deepseek-ai/dsh-session/types'

declare module '@deepseek-ai/dsh-typert-protocol' {
  interface RemoteErrorDetailsMap {
    /** The named Session is neither live nor in session persistence. */
    'session-archive/session-not-found': { readonly sessionId: string }
    /** A live holder or another process still owns a member of the deletion set. */
    'session-archive/delete-busy': { readonly sessionId: string }
    /** The root is a subagent whose creator still exists. */
    'session-archive/delete-origin': { readonly sessionId: string }
    /** The mounted session persistence backend cannot delete. */
    'session-archive/delete-unsupported': { readonly sessionId: string }
    /** Stored history or the registry update failed; survivors are listed. */
    'session-archive/delete-failed': { readonly sessionId: string; readonly remainingSessionIds: readonly string[] }
  }
}

/** Name of a thrown value's error class, without relying on `instanceof` across module copies. */
function errorNameOf(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null) return undefined
  const name = (error as { name?: unknown }).name
  return typeof name === 'string' ? name : undefined
}

/** Surviving Session ids carried by `WorkspaceSessionDeleteFailedError`. */
function remainingOf(error: unknown): string[] {
  if (typeof error !== 'object' || error === null) return []
  const remaining = (error as { remainingSessionIds?: unknown }).remainingSessionIds
  return Array.isArray(remaining) ? remaining.map(String) : []
}

/**
 * Project a `workspaceRegistry.deleteSession` rejection into the stable
 * Remote failure vocabulary this plugin serves.
 * @param sessionId - the requested Session id.
 * @param error - the rejection thrown by the registry.
 * @returns a RemoteError the Gateway carries to the browser with its code and details.
 */
export function deleteFailure(sessionId: SessionId, error: unknown): RemoteError {
  const message = error instanceof Error ? error.message : String(error)
  const id = String(sessionId)
  switch (errorNameOf(error)) {
    case 'WorkspaceUnknownSessionError':
      return new RemoteError('session-archive/session-not-found', message, { sessionId: id })
    case 'WorkspaceSessionDeleteOriginError':
      return new RemoteError('session-archive/delete-origin', message, { sessionId: id })
    case 'WorkspaceSessionDeleteUnsupportedError':
      return new RemoteError('session-archive/delete-unsupported', message, { sessionId: id })
    case 'WorkspaceSessionReleaseTimeoutError':
    case 'SessionAlreadyOwnedError':
      return new RemoteError('session-archive/delete-busy', message, { sessionId: id })
    case 'WorkspaceSessionDeleteFailedError':
      return new RemoteError('session-archive/delete-failed', message, {
        sessionId: id,
        remainingSessionIds: remainingOf(error),
      })
    default:
      return new RemoteError('session-archive/delete-failed', message, {
        sessionId: id,
        remainingSessionIds: [],
      })
  }
}

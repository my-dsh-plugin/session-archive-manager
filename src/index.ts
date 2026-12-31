/**
 * session-archive-manager: a DeepSeek Harness plugin that manages archived
 * sessions from the Settings page. Archived sessions have no surface in the
 * harness itself — grouping surfaces hide them everywhere — so this plugin
 * adds one: view the archive set, unarchive sessions back into their
 * retained accounting slots, delete single sessions, delete a selection, or
 * delete the whole archive at once.
 *
 * DSH 0.4 ships `workspaces.unarchiveSession` to the browser and
 * `workspaceRegistry.deleteSession` on the Host, but no Client Remote for
 * deletion. The Host half below exposes that one missing operation as
 * `sessionArchive/deleteSession`; every other step stays on the browser side.
 *
 * @module dsh-session-archive-manager
 */

import type { Context } from '@deepseek-ai/cordis'
import { TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'
import type {} from '@deepseek-ai/dsh-api-session-controller/types'
import type {} from '@deepseek-ai/dsh-workspace'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import { deleteFailure } from './delete-errors.ts'
import { attachRemote } from './remote-marker.ts'

/** Cordis service key and Typert Remote namespace of the Host half. */
export const REMOTE_NAMESPACE = 'sessionArchive'

/** Result of one permanent Session deletion. */
export interface SessionArchiveDeleteValue {
  /** The deleted Session ids: the requested root first, then its descendants. */
  readonly deletedSessionIds: readonly SessionId[]
}

/**
 * Host half: exposes permanent Session deletion to the plugin's browser half.
 *
 * The method takes one plain identifier argument, so the Gateway's SRC
 * reflection derives its `sessionId` wire parameter and validates JSON values
 * without a generated Typert artifact. A non-owner Peer still passes the
 * Gateway's access control on the touched `session` resource.
 */
export default class SessionArchiveHost extends TypertRemoteService {
  static inject = ['workspaceRegistry']

  /**
   * @param ctx - Host plugin context carrying the Workspace registry.
   */
  constructor(ctx: Context) {
    super(ctx, REMOTE_NAMESPACE, { namespace: REMOTE_NAMESPACE })
  }

  /**
   * Permanently delete one Session with its subagent and side-conversation
   * descendants. Live work is stopped by the registry before removal.
   * @param sessionId - Session to delete.
   * @returns the deleted Session ids, root first.
   */
  async deleteSession(sessionId: SessionId): Promise<SessionArchiveDeleteValue> {
    try {
      const deleted = await this.ctx.workspaceRegistry.deleteSession(sessionId)
      // Deleting a cold stored Session does not dispose a live Session, so the
      // Session Controller's usual `api-session/removed` frame never fires.
      // Announce the gone ids on the forwarded event so every open client
      // drops the deleted row instead of showing it under Ungrouped.
      for (const id of deleted) this.ctx.emit('api-session/removed', id)
      return { deletedSessionIds: [...deleted] }
    } catch (error: unknown) {
      throw deleteFailure(sessionId, error)
    }
  }
}

attachRemote(SessionArchiveHost.prototype, 'deleteSession', {
  name: 'deleteSession',
  resources: { session: (sessionId: SessionId) => sessionId },
})

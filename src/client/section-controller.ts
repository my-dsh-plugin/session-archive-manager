/**
 * The section's data logic: cross-referencing the live workspaces archive
 * set with the live session summaries, the sequential batch-action runner,
 * and the Host Remote call that permanently deletes one Session. Pure
 * functions of their inputs — no Cordis, no React — so every decision is
 * unit-testable.
 *
 * @module dsh-session-archive-manager/client/section-controller
 */

import type { SessionId } from '@deepseek-ai/dsh-session/types'
// The CLIENT-side summary shape the runtime store carries (id/displayTitle/
// projectionValues) — NOT the wire shape the host sends. Reading the wire
// fields off the store's rows yields no titles.
import type { SessionListState, SessionSummary } from '@deepseek-ai/dsh-api-session-controller/client'
import type { WorkspaceId, WorkspaceSnapshot, WorkspaceView } from '@deepseek-ai/dsh-api-workspace-controller/client'

/** Typert Remote endpoint the Host half serves for permanent deletion. */
export const DELETE_ENDPOINT = 'sessionArchive/deleteSession'

/** One archived session row the settings page renders, in archive order. */
export interface ArchiveRow {
  /** The archived session id. */
  sessionId: SessionId
  /**
   * Human-facing label exactly as the sidebar shows it (durable title,
   * project basename, then the raw id); undefined only when the session has
   * no summary at all (its log vanished, or the list has not caught up).
   */
  title: string | undefined
  /** Working directory (header.cwd passthrough); absent when unrecorded. */
  cwd: string | undefined
  /** Last-updated instant (ms since epoch). */
  updatedAt: number
  /** Derived conversation-not-started bit, passthrough of the summary. */
  blank: boolean
  /** Whether the session has an attached running agent. */
  running: boolean
  /** The accounting workspace id, when a workspace accounts the session. */
  workspaceId: WorkspaceId | undefined
  /** The accounting workspace display title, when accounted. */
  workspaceTitle: string | undefined
}

/** The section's live snapshot. */
export interface ArchiveSnapshot {
  status: 'loading' | 'ready'
  /** Archived rows in archive order. */
  rows: readonly ArchiveRow[]
  /** Rows grouped by accounting workspace, in registry order; ungrouped last. */
  groups: readonly ArchiveGroup[]
}

/** Observable source the renderer binds as a snapshot hook. */
export interface CardSource<T> {
  getSnapshot(): T
  subscribe(listener: () => void): () => void
}

/** The section's batch-action outcome: which ids failed and why. */
export interface BatchResult {
  failed: Array<{
    sessionId: SessionId
    message: string
    /** RPC code extracted from the service or Remote error, when one is present. */
    code?: string
  }>
}

/** Bare RPC face of `ctx.connection.rpc` that the delete call needs. */
export interface HostRpc {
  call(channel: string, endpoint: string, payload: unknown, signal?: AbortSignal): Promise<
    | { readonly ok: true; readonly value: unknown }
    | {
      readonly ok: false
      readonly error: { readonly code: string; readonly message: string; readonly details?: unknown }
    }
  >
}

/** A refused Host Remote call, formatted like the runtime's workspace command errors. */
export class ArchiveActionError extends Error {
  /**
   * @param rpcCode - stable Host/Remote failure code.
   * @param message - business diagnostic from the Host.
   * @param details - typed failure details, when the Host supplied them.
   */
  constructor(
    readonly rpcCode: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(`workspace session delete failed: ${rpcCode}: ${message}`)
    this.name = 'ArchiveActionError'
  }
}

/**
 * Permanently delete one Session through the plugin's Host Remote. The call
 * rides Connection's `/api` channel directly because the endpoint is served
 * in the Gateway's source (SRC) mode without a generated Client contribution.
 * @param rpc - the client Connection RPC face.
 * @param sessionId - Session to delete.
 */
export async function deleteSessionThrough(rpc: HostRpc, sessionId: SessionId): Promise<void> {
  let result: Awaited<ReturnType<HostRpc['call']>>
  try {
    result = await rpc.call('/api', DELETE_ENDPOINT, { args: { sessionId: String(sessionId) } })
  } catch (error: unknown) {
    throw new ArchiveActionError(
      'session-archive/connection',
      error instanceof Error ? error.message : String(error),
    )
  }
  if (!result.ok) throw new ArchiveActionError(result.error.code, result.error.message, result.error.details)
}

/**
 * The display label of one client-side session summary: `displayTitle` is
 * always present on the store's rows (title → project basename → id); the
 * `title` fallback covers a row shape without it.
 * @param summary - the client-side session summary row.
 * @returns the display label, or `undefined` when the row carries neither.
 */
export function titleOf(summary: SessionSummary): string | undefined {
  return summary.displayTitle || summary.title
}

/**
 * Cross-reference the archive set with the session summaries and workspace
 * views into display rows, in archive order. A session id with no summary
 * (its log vanished, or the list has not caught up) still renders as a row
 * with no title, so the stale id stays actionable.
 * @param archived - the registry-global archive set, in archive order.
 * @param byId - session summaries keyed by id.
 * @param workspaces - workspace views; used for accounting titles.
 * @returns the rows, one per archived id.
 */
export function assembleRows(
  archived: readonly SessionId[],
  byId: Readonly<Record<string, SessionSummary>>,
  workspaces: readonly WorkspaceView[],
): ArchiveRow[] {
  const account = new Map<SessionId, WorkspaceView>()
  for (const workspace of workspaces) {
    for (const sessionId of workspace.sessionIds) account.set(sessionId, workspace)
  }
  return archived.map(sessionId => {
    const summary = byId[String(sessionId)]
    const workspace = account.get(sessionId)
    return {
      sessionId,
      ...summary === undefined
        ? { title: undefined, cwd: undefined, updatedAt: 0, blank: true, running: false }
        : {
          title: titleOf(summary),
          cwd: summary.cwd,
          updatedAt: summary.updatedAt,
          blank: summary.blank,
          running: summary.running,
        },
      workspaceId: workspace?.workspaceId,
      workspaceTitle: workspace?.title,
    }
  })
}

/** One workspace group of archived rows; the ungrouped bucket has no id or title. */
export interface ArchiveGroup {
  /** The accounting workspace id; undefined for unaccounted sessions. */
  workspaceId: WorkspaceId | undefined
  /** The workspace display title; undefined for the ungrouped bucket. */
  workspaceTitle: string | undefined
  /** Rows in this group, in archive order. */
  rows: readonly ArchiveRow[]
}

/**
 * Group flat archive rows by their accounting workspace, in workspace
 * registry order; sessions no workspace accounts fall into one final
 * ungrouped bucket. Grouping is by workspace id, never by title (duplicate
 * titles are legal), so two same-named workspaces stay separate groups.
 * @param rows - flat archived rows in archive order.
 * @param workspaces - workspace views in registry display order.
 * @returns the groups; empty rows produce no groups.
 */
export function groupRows(
  rows: readonly ArchiveRow[],
  workspaces: readonly WorkspaceView[],
): ArchiveGroup[] {
  const byWorkspace = new Map<WorkspaceId, ArchiveRow[]>()
  const ungrouped: ArchiveRow[] = []
  for (const row of rows) {
    if (row.workspaceId === undefined) {
      ungrouped.push(row)
      continue
    }
    const list = byWorkspace.get(row.workspaceId)
    if (list === undefined) byWorkspace.set(row.workspaceId, [row])
    else list.push(row)
  }
  const groups: ArchiveGroup[] = []
  for (const workspace of workspaces) {
    const list = byWorkspace.get(workspace.workspaceId)
    if (list === undefined) continue
    byWorkspace.delete(workspace.workspaceId)
    groups.push({ workspaceId: workspace.workspaceId, workspaceTitle: workspace.title, rows: list })
  }
  if (ungrouped.length > 0) {
    groups.push({ workspaceId: undefined, workspaceTitle: undefined, rows: ungrouped })
  }
  return groups
}

/** Whether two row lists are equal field-by-field (archive sets are small). */
function rowsEqual(left: readonly ArchiveRow[], right: readonly ArchiveRow[]): boolean {
  if (left.length !== right.length) return false
  return left.every((row, index) => {
    const other = right[index]
    return other !== undefined
      && row.sessionId === other.sessionId
      && row.title === other.title
      && row.cwd === other.cwd
      && row.updatedAt === other.updatedAt
      && row.blank === other.blank
      && row.running === other.running
      && row.workspaceId === other.workspaceId
      && row.workspaceTitle === other.workspaceTitle
  })
}

/** Whether two group lists carry the same workspace sequence (rows are compared separately). */
function groupsEqual(left: readonly ArchiveGroup[], right: readonly ArchiveGroup[]): boolean {
  return left.length === right.length
    && left.every((group, index) => group.workspaceId === right[index]?.workspaceId)
}

/**
 * Create the section's live source: a derived snapshot rebuilt on every
 * change of either feed, with a stable snapshot reference between changes.
 * @param workspaces - the live workspaces list feed.
 * @param sessions - the live sessions list feed.
 * @returns the observable source plus its disposal.
 */
export function createArchiveSource(
  workspaces: { getSnapshot(): WorkspaceSnapshot; subscribe(listener: () => void): () => void },
  sessions: { getSnapshot(): SessionListState; subscribe(listener: () => void): () => void },
): { source: CardSource<ArchiveSnapshot>; dispose(): void } {
  const build = (): ArchiveSnapshot => {
    const workspace = workspaces.getSnapshot()
    const session = sessions.getSnapshot()
    // byId is keyed by the branded SessionId; widening to string keys for the
    // lookup table is a type-only cast — the keys are plain strings at runtime.
    const byId = session.byId as unknown as Readonly<Record<string, SessionSummary>>
    const rows = assembleRows(workspace.archivedSessionIds, byId, workspace.items)
    const groups = groupRows(rows, workspace.items)
    const ready = workspace.phase === 'ready' && session.phase === 'ready'
    return { status: ready ? 'ready' : 'loading', rows, groups }
  }
  let snapshot = build()
  const listeners = new Set<() => void>()
  const rebuild = (): void => {
    const next = build()
    // A feed update that leaves the derived rows and group sequence unchanged
    // keeps the prior snapshot reference, so renderers do not re-render on
    // no-op refreshes.
    if (next.status === snapshot.status
      && rowsEqual(next.rows, snapshot.rows)
      && groupsEqual(next.groups, snapshot.groups)) return
    snapshot = next
    for (const listener of [...listeners]) listener()
  }
  const offWorkspaces = workspaces.subscribe(rebuild)
  const offSessions = sessions.subscribe(rebuild)
  return {
    source: {
      getSnapshot: () => snapshot,
      subscribe: (listener) => {
        listeners.add(listener)
        return () => { listeners.delete(listener) }
      },
    },
    dispose: () => {
      offWorkspaces()
      offSessions()
    },
  }
}

/**
 * Run one action over ids in order, collecting per-id failures instead of
 * stopping at the first: a partially successful batch still reports the
 * failures, and the live feeds already reflect the successes.
 * @param sessionIds - ids to act on, in order.
 * @param action - one id's operation.
 * @returns the failed ids with their messages.
 */
export async function runActions(
  sessionIds: readonly SessionId[],
  action: (sessionId: SessionId) => Promise<void>,
): Promise<BatchResult> {
  const failed: BatchResult['failed'] = []
  for (const sessionId of sessionIds) {
    try {
      await action(sessionId)
    } catch (error: unknown) {
      failed.push(failureOf(sessionId, error))
    }
  }
  return { failed }
}

/**
 * Extract the RPC code from an action failure: our own `ArchiveActionError`
 * carries it on `rpcCode`, the runtime's `WorkspaceCommandError` on
 * `rpcError.code`, and the message fallback keeps older error shapes readable.
 * @param error - the thrown rejection.
 * @returns the business code, when one is present.
 */
export function failureCodeOf(error: unknown): string | undefined {
  if (typeof error === 'object' && error !== null) {
    const rpcCode = (error as { rpcCode?: unknown }).rpcCode
    if (typeof rpcCode === 'string') return rpcCode
    const rpcError = (error as { rpcError?: { code?: unknown } }).rpcError
    if (typeof rpcError?.code === 'string') return rpcError.code
    const code = (error as { code?: unknown }).code
    if (typeof code === 'string' && code !== 'WORKSPACE_COMMAND_REFUSED') return code
  }
  const message = error instanceof Error ? error.message : String(error)
  return /^workspace session (?:unarchive|delete) failed: ([^\s:]+): /.exec(message)?.[1]
}

/**
 * Project one action failure into the page's failure record.
 * @param sessionId - the failed id.
 * @param error - the thrown rejection.
 * @returns the structured failure.
 */
export function failureOf(sessionId: SessionId, error: unknown): BatchResult['failed'][number] {
  const message = error instanceof Error ? error.message : String(error)
  const code = failureCodeOf(error)
  return {
    sessionId,
    message,
    ...code === undefined ? {} : { code },
  }
}

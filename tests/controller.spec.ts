/**
 * Controller tests for the archived-sessions settings page: row assembly,
 * the derived live source, the batch-action runner, and the Host delete call.
 *
 * @module dsh-session-archive-manager/tests/controller
 */

import { describe, expect, it, vi } from 'vitest'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { SessionListState, SessionSummary } from '@deepseek-ai/dsh-api-session-controller/client'
import type { WorkspaceSnapshot, WorkspaceView } from '@deepseek-ai/dsh-api-workspace-controller/client'
import {
  ArchiveActionError,
  assembleRows,
  createArchiveSource,
  deleteSessionThrough,
  failureCodeOf,
  groupRows,
  runActions,
  titleOf,
} from '../src/client/section-controller.ts'
import type { HostRpc } from '../src/client/section-controller.ts'
import { shouldResetArchivedFilter, sidebarHidePreference } from '../src/client/sidebar-hide.ts'

/** A minimal controllable observable feed with the store's subscribe shape. */
function feed<T>(initial: T) {
  let value = initial
  const listeners = new Set<() => void>()
  return {
    getSnapshot: (): T => value,
    subscribe: (listener: () => void): (() => void) => {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    update(next: T): void {
      value = next
      for (const listener of [...listeners]) listener()
    },
  }
}

const sid = (id: string) => id as SessionId

function summary(id: string, overrides: Partial<SessionSummary> = {}): SessionSummary {
  return {
    id: sid(id),
    displayTitle: id,
    updatedAt: 1,
    running: false,
    blank: true,
    retainedBy: {},
    ...overrides,
  }
}

function workspace(id: string, sessionIds: string[], title = id): WorkspaceView {
  return {
    workspaceId: id as WorkspaceView['workspaceId'],
    defaultEnvironmentId: `env-${id}` as WorkspaceView['defaultEnvironmentId'],
    path: `/w/${id}`,
    title,
    sessionIds: sessionIds.map(sid),
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  }
}

const emptyWorkspace = (): WorkspaceSnapshot => ({
  items: [],
  archivedSessionIds: [],
  pinnedSessionIds: [],
  state: 'idle',
  phase: 'ready',
  error: null,
})

const emptySessions = (): SessionListState => ({
  ids: [],
  byId: {},
  phase: 'ready',
  projectionsBySession: {},
})

describe('assembleRows', () => {
  it('cross-references archive ids with summaries and workspace accounting, in archive order', () => {
    const byId = {
      's1': summary('s1', {
        displayTitle: 'hello',
        updatedAt: 5,
        blank: false,
        cwd: '/w/w1',
      }),
      's2': summary('s2', { updatedAt: 3 }),
    }
    const workspaces = [workspace('w1', ['s1'])]
    const rows = assembleRows([sid('s1'), sid('s2'), sid('ghost')], byId, workspaces)

    expect(rows).toHaveLength(3)
    expect(rows[0]).toMatchObject({
      sessionId: 's1',
      title: 'hello',
      cwd: '/w/w1',
      updatedAt: 5,
      blank: false,
      workspaceId: 'w1',
      workspaceTitle: 'w1',
    })
    expect(rows[1]).toMatchObject({
      sessionId: 's2',
      title: 's2',
      workspaceId: undefined,
      workspaceTitle: undefined,
    })
    // A stale id with no summary still renders as an actionable row.
    expect(rows[2]).toMatchObject({
      sessionId: 'ghost',
      title: undefined,
      updatedAt: 0,
      workspaceId: undefined,
      workspaceTitle: undefined,
    })
  })

  it('reads the client-side display title, preferring displayTitle over title', () => {
    expect(titleOf(summary('s1', { displayTitle: 'hello' }))).toBe('hello')
    expect(titleOf({ id: sid('s2'), title: 'named' } as SessionSummary)).toBe('named')
    expect(titleOf({ id: sid('s3') } as SessionSummary)).toBeUndefined()
  })
})

describe('groupRows', () => {
  const row = (id: string, workspaceId?: string): ReturnType<typeof assembleRows>[number] => ({
    sessionId: sid(id),
    title: id,
    cwd: undefined,
    updatedAt: 1,
    blank: false,
    running: false,
    workspaceId: workspaceId as ReturnType<typeof assembleRows>[number]['workspaceId'],
    workspaceTitle: workspaceId,
  })

  it('groups by workspace id in registry order and collects the ungrouped bucket last', () => {
    const workspaces = [workspace('w2', ['s3', 's4']), workspace('w1', ['s1'])]
    const groups = groupRows(
      [row('s1', 'w1'), row('s2'), row('s3', 'w2'), row('s4', 'w2')],
      workspaces,
    )
    expect(groups.map(group => group.workspaceId)).toEqual(['w2', 'w1', undefined])
    expect(groups[0]?.rows.map(item => item.sessionId)).toEqual(['s3', 's4'])
    expect(groups[1]?.rows.map(item => item.sessionId)).toEqual(['s1'])
    expect(groups[2]?.workspaceTitle).toBeUndefined()
    expect(groups[2]?.rows.map(item => item.sessionId)).toEqual(['s2'])
  })

  it('keeps same-titled workspaces in separate groups (grouping is by id)', () => {
    const workspaces = [
      workspace('w1', ['s1'], 'same'),
      workspace('w2', ['s2'], 'same'),
    ]
    const groups = groupRows([row('s2', 'w2'), row('s1', 'w1')], workspaces)
    expect(groups.map(group => group.workspaceId)).toEqual(['w1', 'w2'])
    expect(groups[0]?.rows.map(item => item.sessionId)).toEqual(['s1'])
    expect(groups[1]?.rows.map(item => item.sessionId)).toEqual(['s2'])
  })

  it('produces no groups from empty rows', () => {
    expect(groupRows([], [workspace('w1', [])])).toEqual([])
  })
})

describe('createArchiveSource', () => {
  it('publishes a stable snapshot between changes and rebuilds on feed updates', () => {
    const workspaces = feed<WorkspaceSnapshot>(emptyWorkspace())
    const sessions = feed<SessionListState>(emptySessions())
    const { source, dispose } = createArchiveSource(workspaces, sessions)

    const first = source.getSnapshot()
    expect(first.status).toBe('ready')
    expect(first.rows).toEqual([])

    // Unrelated updates keep the same snapshot reference until rows move.
    sessions.update({ ...emptySessions(), ids: [sid('x')], byId: { [sid('x')]: summary('x') } })
    expect(source.getSnapshot()).toBe(first)

    workspaces.update({ ...emptyWorkspace(), archivedSessionIds: [sid('x')] })
    const second = source.getSnapshot()
    expect(second).not.toBe(first)
    expect(second.rows).toHaveLength(1)
    expect(second.rows[0]).toMatchObject({ sessionId: 'x', title: 'x' })

    // Subscribers are notified on rebuilds and stop after dispose.
    const listener = vi.fn()
    const stop = source.subscribe(listener)
    sessions.update(emptySessions())
    expect(listener).toHaveBeenCalledTimes(1)
    stop()
    dispose()
    workspaces.update({ ...emptyWorkspace(), archivedSessionIds: [] })
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('reports loading until both live feeds are ready', () => {
    const workspaces = feed<WorkspaceSnapshot>({ ...emptyWorkspace(), phase: 'pending' })
    const sessions = feed<SessionListState>(emptySessions())
    const { source, dispose } = createArchiveSource(workspaces, sessions)
    expect(source.getSnapshot().status).toBe('loading')
    workspaces.update(emptyWorkspace())
    expect(source.getSnapshot().status).toBe('ready')
    dispose()
  })
})

describe('runActions', () => {
  it('runs in order and collects per-id failures instead of stopping at the first', async () => {
    const order: string[] = []
    const result = await runActions([sid('a'), sid('b'), sid('c')], async (sessionId) => {
      order.push(String(sessionId))
      if (String(sessionId) === 'b') throw new Error('boom')
    })
    expect(order).toEqual(['a', 'b', 'c'])
    expect(result.failed).toEqual([{ sessionId: 'b', message: 'boom' }])
  })

  it('reports an empty failure list when everything succeeds', async () => {
    const result = await runActions([sid('a')], async () => {})
    expect(result.failed).toEqual([])
  })

  it('extracts the RPC code from runtime WorkspaceCommandError and its message fallback', async () => {
    const commandError = Object.assign(
      new Error("workspace session unarchive failed: workspace/session-not-found: cannot unarchive session 'a'"),
      { name: 'WorkspaceCommandError', code: 'WORKSPACE_COMMAND_REFUSED', rpcError: { code: 'workspace/session-not-found', message: 'x' } },
    )
    const result = await runActions([sid('a'), sid('b')], async (sessionId) => {
      if (String(sessionId) === 'a') throw commandError
      throw new Error("workspace session unarchive failed: gateway/cancelled: aborted")
    })
    expect(result.failed).toEqual([
      { sessionId: 'a', message: expect.stringContaining('workspace/session-not-found'), code: 'workspace/session-not-found' },
      { sessionId: 'b', message: expect.stringContaining('gateway/cancelled'), code: 'gateway/cancelled' },
    ])
  })
})

describe('failureCodeOf', () => {
  it('prefers the structured codes over the raw message', () => {
    expect(failureCodeOf(new ArchiveActionError('session-archive/delete-busy', 'busy'))).toBe('session-archive/delete-busy')
    expect(failureCodeOf({ code: 'WORKSPACE_COMMAND_REFUSED' })).toBeUndefined()
    expect(failureCodeOf('plain')).toBeUndefined()
  })
})

describe('deleteSessionThrough', () => {
  it('calls the plugin Host Remote with the named sessionId argument', async () => {
    const calls: unknown[] = []
    const rpc: HostRpc = {
      call: async (channel, endpoint, payload) => {
        calls.push({ channel, endpoint, payload })
        return { ok: true, value: { deletedSessionIds: ['a'] } }
      },
    }
    await deleteSessionThrough(rpc, sid('a'))
    expect(calls).toEqual([{
      channel: '/api',
      endpoint: 'sessionArchive/deleteSession',
      payload: { args: { sessionId: 'a' } },
    }])
  })

  it('throws ArchiveActionError carrying the Host code and message', async () => {
    const rpc: HostRpc = {
      call: async () => ({
        ok: false,
        error: { code: 'session-archive/session-not-found', message: 'gone', details: { sessionId: 'a' } },
      }),
    }
    await expect(deleteSessionThrough(rpc, sid('a'))).rejects.toMatchObject({
      name: 'ArchiveActionError',
      rpcCode: 'session-archive/session-not-found',
      message: 'workspace session delete failed: session-archive/session-not-found: gone',
      details: { sessionId: 'a' },
    })
  })

  it('folds a thrown carrier failure into the connection code', async () => {
    const rpc: HostRpc = {
      call: async () => { throw new Error('HTTP 503') },
    }
    await expect(deleteSessionThrough(rpc, sid('a'))).rejects.toMatchObject({
      rpcCode: 'session-archive/connection',
      message: expect.stringContaining('HTTP 503'),
    })
  })
})

describe('sidebar archive-hiding preference', () => {
  it('keeps archived sessions hidden in the sidebar by default', () => {
    expect(sidebarHidePreference.getSnapshot()).toBe(true)
  })

  it('resets every visible archived filter only while the preference is enabled', () => {
    expect(shouldResetArchivedFilter(true, 'show')).toBe(true)
    expect(shouldResetArchivedFilter(true, 'only')).toBe(true)
    expect(shouldResetArchivedFilter(true, 'default')).toBe(false)
    expect(shouldResetArchivedFilter(false, 'show')).toBe(false)
    expect(shouldResetArchivedFilter(false, 'only')).toBe(false)
  })
})

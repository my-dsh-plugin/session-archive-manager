/**
 * Host-half tests: the Gateway SRC marker on `deleteSession` and the error
 * projection into the plugin's Remote failure vocabulary.
 *
 * @module dsh-session-archive-manager/tests/host
 */

import { describe, expect, it } from 'vitest'
import { remoteMethods } from '@deepseek-ai/dsh-typert-protocol'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import SessionArchiveHost from '../src/index.ts'
import { deleteFailure } from '../src/delete-errors.ts'

const sid = (id: string) => id as SessionId

function named(name: string, extra: Record<string, unknown> = {}): Error {
  return Object.assign(new Error(`${name} message`), { name, ...extra })
}

describe('deleteFailure', () => {
  it('maps the registry refusals to stable Remote codes with details', () => {
    expect(deleteFailure(sid('s1'), named('WorkspaceUnknownSessionError'))).toMatchObject({
      code: 'session-archive/session-not-found',
      details: { sessionId: 's1' },
    })
    expect(deleteFailure(sid('s1'), named('WorkspaceSessionDeleteOriginError'))).toMatchObject({
      code: 'session-archive/delete-origin',
      details: { sessionId: 's1' },
    })
    expect(deleteFailure(sid('s1'), named('WorkspaceSessionDeleteUnsupportedError'))).toMatchObject({
      code: 'session-archive/delete-unsupported',
      details: { sessionId: 's1' },
    })
    expect(deleteFailure(sid('s1'), named('WorkspaceSessionReleaseTimeoutError'))).toMatchObject({
      code: 'session-archive/delete-busy',
      details: { sessionId: 's1' },
    })
    expect(deleteFailure(sid('s1'), named('SessionAlreadyOwnedError'))).toMatchObject({
      code: 'session-archive/delete-busy',
      details: { sessionId: 's1' },
    })
  })

  it('keeps the surviving ids of a partial deletion failure', () => {
    const failure = deleteFailure(sid('s1'), named('WorkspaceSessionDeleteFailedError', {
      remainingSessionIds: ['s1', 'child'],
    }))
    expect(failure).toMatchObject({
      code: 'session-archive/delete-failed',
      details: { sessionId: 's1', remainingSessionIds: ['s1', 'child'] },
    })
  })

  it('wraps an unexpected failure as a coded delete failure instead of leaking it', () => {
    const failure = deleteFailure(sid('s1'), new Error('disk full'))
    expect(failure).toMatchObject({
      code: 'session-archive/delete-failed',
      message: 'disk full',
      details: { sessionId: 's1', remainingSessionIds: [] },
    })
    expect(failure.isDSHRemoteError).toBe(true)
  })
})

describe('Host Remote marker', () => {
  it('marks deleteSession as a direct Remote carrying the session resource reader', () => {
    const markers = remoteMethods(Object.create(SessionArchiveHost.prototype) as object)
    expect(markers).toHaveLength(1)
    expect(markers[0]).toMatchObject({ method: 'deleteSession', invocation: { kind: 'direct' } })
    expect(typeof markers[0]?.resources?.session).toBe('function')
  })

  it('keeps the simple identifier signature the Gateway SRC parser reads', () => {
    const source = Function.prototype.toString.call(SessionArchiveHost.prototype.deleteSession)
    expect(source).toMatch(/^(?:async\s+)?deleteSession\(sessionId\)/)
  })

  it('binds the sessionArchive Remote namespace and the workspaceRegistry dependency', () => {
    const prototype = SessionArchiveHost.prototype as unknown as {
      constructor: { inject?: readonly string[] }
    }
    expect(prototype.constructor.inject).toEqual(['workspaceRegistry'])
  })
})

describe('host service activation', () => {
  it('mounts with workspaceRegistry and serves sessionArchive.deleteSession', async () => {
    const { Context, Service } = await import('@deepseek-ai/cordis')
    class FakeRegistry extends Service {
      constructor(ctx: InstanceType<typeof Context>) {
        super(ctx, 'workspaceRegistry')
      }
      async deleteSession(sessionId: SessionId): Promise<readonly SessionId[]> {
        if (String(sessionId) === 'missing') throw named('WorkspaceUnknownSessionError')
        return [sessionId, `${String(sessionId)}-child` as SessionId]
      }
    }
    const ctx = new Context()
    const removed: string[] = []
    ctx.on('api-session/removed', (sessionId) => { removed.push(String(sessionId)) })
    await ctx.plugin(FakeRegistry)
    await ctx.plugin(SessionArchiveHost)
    const service = ctx.get('sessionArchive') as SessionArchiveHost
    expect(service).toBeDefined()
    expect(await service.deleteSession(sid('s1'))).toEqual({ deletedSessionIds: ['s1', 's1-child'] })
    expect(removed).toEqual(['s1', 's1-child'])
    await expect(service.deleteSession(sid('missing'))).rejects.toMatchObject({
      code: 'session-archive/session-not-found',
      details: { sessionId: 'missing' },
    })
    expect(removed).toEqual(['s1', 's1-child'])
    expect(remoteMethods(service).map(marker => marker.method)).toEqual(['deleteSession'])
    await ctx.fiber?.dispose?.()
  })
})

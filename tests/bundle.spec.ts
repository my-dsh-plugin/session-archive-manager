/**
 * Shipped-artifact tests: load `lib/index.js` and `lib/client.js` the way the
 * Host Loader and the browser module loader do, then exercise the registered
 * section against fake runtime stores and a fake Connection RPC.
 *
 * @module dsh-session-archive-manager/tests/bundle
 */

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { remoteMethods } from '@deepseek-ai/dsh-typert-protocol'

const clientSource = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
const packageName = (JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { name: string }).name

interface ClientRegistration {
  id: string
  factory: (require: (id: string) => unknown) => Record<string, unknown>
  meta?: () => { stylesheets?: Record<string, { text: (context: unknown) => string }> }
}

function loadClientRegistration(): ClientRegistration {
  const holder: { registration?: ClientRegistration } = {}
  const window = {
    __ModuleLoader__: {
      load(registration: ClientRegistration) {
        holder.registration = registration
      },
    },
  }
  // The file is the module-loader registration script served to the browser.
  new Function('window', clientSource)(window)
  if (holder.registration === undefined) throw new Error('client bundle registered nothing')
  return holder.registration
}

interface FakeFeed<T> {
  getSnapshot(): T
  subscribe(listener: () => void): () => void
}

function feed<T>(value: T): FakeFeed<T> {
  return { getSnapshot: () => value, subscribe: () => () => {} }
}

function fakeContext(rpcResult: unknown = { ok: true, value: { deletedSessionIds: [] } }) {
  const calls: unknown[] = []
  const unarchived: string[] = []
  const effects: Array<() => void> = []
  const registrations: Array<{ options: Record<string, unknown>; component: unknown }> = []
  const sidebarEntries: Array<{ store?: unknown }> = []
  const sidebarListeners = new Set<() => void>()
  let refreshCount = 0
  const workspaces = feed({
    items: [],
    archivedSessionIds: ['s1', 's2'],
    pinnedSessionIds: [],
    state: 'idle' as const,
    phase: 'ready' as const,
    error: null,
  })
  const sessions = feed({
    ids: ['s1', 's2'],
    byId: {
      s1: { id: 's1', displayTitle: 'First', updatedAt: 10, running: false, blank: false, retainedBy: {} },
      s2: { id: 's2', displayTitle: 'Second', updatedAt: 20, running: false, blank: true, retainedBy: {} },
    },
    phase: 'ready' as const,
    projectionsBySession: {},
  })
  const ctx = {
    effect(operation: () => (() => void) | void) {
      const dispose = operation()
      if (typeof dispose === 'function') effects.push(dispose)
      return dispose
    },
    locale: {
      bind: (namespace: string) => (key: string, params?: Record<string, unknown>) =>
        params === undefined ? `${namespace}.${key}` : `${namespace}.${key}:${JSON.stringify(params)}`,
      register: () => () => {},
    },
    slots: {
      inject: (_name: string, operation: () => unknown) => operation(),
      register: (options: Record<string, unknown>, component: unknown) => {
        registrations.push({ options, component })
        return () => {}
      },
      entriesOfSlot: (key: string) => key === 'sidebar.workspaces' ? sidebarEntries : [],
      subscribe: (key: string, listener: () => void) => {
        if (key !== 'sidebar.workspaces') return () => {}
        sidebarListeners.add(listener)
        return () => { sidebarListeners.delete(listener) }
      },
    },
    workspaces: {
      list: workspaces,
      unarchiveSession: async (sessionId: string) => { unarchived.push(sessionId) },
    },
    sessions: {
      list: sessions,
      refresh: async () => { refreshCount += 1 },
    },
    connection: {
      rpc: {
        call: async (...args: unknown[]) => {
          calls.push(args)
          return rpcResult
        },
      },
    },
  }
  return {
    ctx,
    calls,
    unarchived,
    effects,
    registrations,
    sidebarEntries,
    refreshCount: () => refreshCount,
    fireSidebar: () => { for (const listener of [...sidebarListeners]) listener() },
  }
}

describe('shipped host bundle', () => {
  it('imports, carries the Remote marker, and keeps the SRC identifier signature', async () => {
    const hostModule: { default: new (...args: never[]) => unknown } = await import(
      new URL('../lib/index.js', import.meta.url).href
    )
    const Host = hostModule.default
    const markers = remoteMethods(Object.create(Host.prototype) as object)
    expect(markers).toHaveLength(1)
    expect(markers[0]).toMatchObject({ method: 'deleteSession', invocation: { kind: 'direct' } })
    const source = Function.prototype.toString.call(
      (Host.prototype as unknown as { deleteSession: () => unknown }).deleteSession,
    )
    expect(source).toMatch(/^(?:async\s+)?deleteSession\(sessionId\)/)
  })
})

describe('shipped client bundle', () => {
  it('registers one module with deferred stylesheet metadata and exports apply/inject', () => {
    const registration = loadClientRegistration()
    expect(registration.id).toBe(packageName)
    const styles = registration.meta?.().stylesheets ?? {}
    const css = styles['src/client/section.module.css']?.text({})
    expect(css).toContain('.sam')
    expect(css).toContain('border-radius: 12px')
    expect(css).not.toContain('data-plugin')

    const exports = registration.factory(name => {
      if (name === 'react' || name === 'react/jsx-runtime' || name === '@deepseek-ai/dsh-client-ui-primitives/client') {
        return {}
      }
      throw new Error(`unexpected require ${name}`)
    })
    expect(typeof exports.apply).toBe('function')
    expect(exports.inject).toEqual(['slots', 'locale', 'workspaces', 'sessions', 'connection'])
  })

  it('mounts the settings section and drives unarchive/delete through the runtime faces', async () => {
    const registration = loadClientRegistration()
    const exports = registration.factory(() => ({})) as {
      apply(ctx: unknown): void
    }
    const { ctx, calls, unarchived, registrations, refreshCount } = fakeContext()
    exports.apply(ctx)
    expect(registrations).toHaveLength(1)
    const { options } = registrations[0] ?? {}
    expect(options).toMatchObject({
      name: 'settings.section',
      id: 'session-archive-manager',
      order: 16,
      locale: 'session-archive-manager',
    })
    expect((options?.label as () => string)()).toBe('session-archive-manager.nav')

    const face = (options?.inject as () => {
      capable: boolean
      hooks: { archivedRows: FakeFeed<{ rows: Array<{ sessionId: string; title?: string }> }> }
      actions: {
        unarchive(ids: readonly string[]): Promise<{ failed: unknown[] }>
        remove(ids: readonly string[]): Promise<{ failed: unknown[] }>
      }
    })()
    expect(face.capable).toBe(true)
    const snapshot = face.hooks.archivedRows.getSnapshot()
    expect(snapshot.rows.map(row => [row.sessionId, row.title])).toEqual([['s1', 'First'], ['s2', 'Second']])

    expect(await face.actions.unarchive(['s2'])).toEqual({ failed: [] })
    expect(unarchived).toEqual(['s2'])

    expect(await face.actions.remove(['s1'])).toEqual({ failed: [] })
    expect(calls[0]).toEqual(['/api', 'sessionArchive/deleteSession', { args: { sessionId: 's1' } }])
    expect(refreshCount()).toBe(1)
  })

  it('surfaces a refused Host deletion as a coded batch failure', async () => {
    const registration = loadClientRegistration()
    const exports = registration.factory(() => ({})) as { apply(ctx: unknown): void }
    const { ctx, registrations, refreshCount } = fakeContext({
      ok: false,
      error: { code: 'session-archive/delete-busy', message: 'still busy', details: { sessionId: 's1' } },
    })
    exports.apply(ctx)
    const options = registrations[0]?.options as { inject: () => { actions: { remove(ids: readonly string[]): Promise<{ failed: Array<{ code?: string }> }> } } }
    const result = await options.inject().actions.remove(['s1'])
    expect(result.failed).toHaveLength(1)
    expect(result.failed[0]?.code).toBe('session-archive/delete-busy')
    expect(refreshCount()).toBe(0)
  })

  it('binds the ui-workspace view store and registers the archived-filter guard once the sidebar exists', () => {
    const registration = loadClientRegistration()
    const exports = registration.factory(() => ({})) as { apply(ctx: unknown): void }
    const { ctx, registrations, sidebarEntries, fireSidebar } = fakeContext()
    exports.apply(ctx)
    expect(registrations.some(entry => entry.options.name === 'shell.overlay')).toBe(false)

    const handle = { create: () => ({}) }
    sidebarEntries.push({ store: handle })
    fireSidebar()

    const guard = registrations.find(entry => entry.options.name === 'shell.overlay')
    expect(guard?.options).toMatchObject({
      name: 'shell.overlay',
      id: 'session-archive-manager.archived-filter-guard',
      store: handle,
    })
    expect(typeof guard?.component).toBe('function')

    // Repeated sidebar mutations do not stack duplicate guard registrations.
    fireSidebar()
    expect(registrations.filter(entry => entry.options.name === 'shell.overlay')).toHaveLength(1)

    // A fresh shared store handle (ui-workspace HMR or re-enable) rebinds the guard.
    const nextHandle = { create: () => ({}) }
    sidebarEntries[0] = { store: nextHandle }
    fireSidebar()
    const guards = registrations.filter(entry => entry.options.name === 'shell.overlay')
    expect(guards).toHaveLength(2)
    expect(guards[1]?.options.store).toBe(nextHandle)
  })
})

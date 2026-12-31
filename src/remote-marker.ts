/**
 * Attach a Typert `Remote` marker to one prototype method without a decorator
 * transform in the plugin's small standalone build.
 *
 * `Remote` is the public decorator factory from `@deepseek-ai/dsh-typert-protocol`.
 * Applying its returned decorator here, and running the initializer it
 * registers on a throwaway instance, produces the exact prototype marker the
 * Host Gateway reads through `remoteMethods()`.
 *
 * @module dsh-session-archive-manager/remote-marker
 */

import { Remote } from '@deepseek-ai/dsh-typert-protocol'

type MethodDecoratorContextLike = {
  readonly kind: 'method'
  readonly name: string
  readonly static: boolean
  readonly private: boolean
  addInitializer(initializer: (this: object) => void): void
}

/** Options accepted by the overloads of the `@Remote` decorator. */
export type RemoteMarkerOptions =
  | string
  | {
    readonly name: string
    readonly resources?: Readonly<Record<string, (...args: never[]) => string | readonly string[] | undefined>>
  }

/**
 * Mark one public instance method as a direct Remote invocation on the
 * prototype of `prototype`'s class.
 * @param prototype - class prototype that owns the method.
 * @param method - method name on the prototype.
 * @param options - exported endpoint name, or `{ name, resources }`.
 */
export function attachRemote(prototype: object, method: string, options: RemoteMarkerOptions): void {
  const decorate = (typeof options === 'string'
    ? Remote(options)
    : Remote(options as never)) as unknown as (
    target: unknown,
    context: MethodDecoratorContextLike,
  ) => void
  const initializers: Array<(this: object) => void> = []
  decorate(Reflect.get(prototype, method), {
    kind: 'method',
    name: method,
    static: false,
    private: false,
    addInitializer(initializer) {
      initializers.push(initializer)
    },
  })
  const probe = Object.create(prototype) as object
  for (const initializer of initializers) initializer.call(probe)
}

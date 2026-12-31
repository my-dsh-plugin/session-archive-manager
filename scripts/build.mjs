#!/usr/bin/env node
/**
 * Self-contained build for the plugin: no harness checkout required.
 *
 * - lib/index.js  Host entry: ESM bundle with every bare import external, so
 *                 the DSH installation supplies @deepseek-ai/* at runtime.
 * - lib/client.js Browser entry: the DSH module-loader registration factory
 *                 plus deferred stylesheet metadata (`meta()`), matching the
 *                 client-module metadata format introduced in DSH 0.2.2-rc.2.
 */

import { build } from 'esbuild'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = resolve(root, 'lib')
const packageName = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')).name

/** Stylesheet path within the package -> transformed CSS text. */
const stylesheets = new Map()

/** Turn a CSS module into a class-name map; its CSS is published through `meta()`. */
const cssModules = {
  name: 'dsh-css-modules',
  setup(builder) {
    builder.onLoad({ filter: /\.module\.css$/ }, (args) => {
      const packagePath = relative(root, args.path).split(sep).join('/')
      const source = readFileSync(args.path, 'utf8')
      const digest = createHash('sha1').update(packagePath).digest('base64url')
        .replace(/[^A-Za-z0-9]/g, '').slice(0, 5)
      const prefix = `sam${digest}_`
      const classNames = new Map()
      const css = source.replace(/\.([A-Za-z_][A-Za-z0-9_-]*)/g, (_match, name) => {
        if (!classNames.has(name)) classNames.set(name, `${prefix}${name}`)
        return `.${classNames.get(name)}`
      })
      stylesheets.set(packagePath, css)
      return {
        loader: 'js',
        contents: `export default ${JSON.stringify(Object.fromEntries(classNames))};`,
        resolveDir: dirname(args.path),
      }
    })
  },
}

function indent(text, spaces) {
  const pad = ' '.repeat(spaces)
  return text.split('\n').map(line => (line.length === 0 ? line : pad + line)).join('\n')
}

function clientBundle(factoryCode) {
  const entries = [...stylesheets.entries()].map(([packagePath, css]) =>
    `${JSON.stringify(packagePath)}:{text:()=>${JSON.stringify(css)}}`).join(',')
  return [
    'window.__ModuleLoader__.load({',
    `  id: ${JSON.stringify(packageName)},`,
    '  factory: (require) => {',
    '    var module = { exports: {} };',
    '    var exports = module.exports;',
    indent(factoryCode.trimEnd(), 4),
    '    return module.exports;',
    '  },',
    `  meta: () => ({ stylesheets: {${entries}} }),`,
    '});',
    '',
  ].join('\n')
}

rmSync(outDir, { recursive: true, force: true })
mkdirSync(outDir, { recursive: true })

await build({
  entryPoints: [resolve(root, 'src/index.ts')],
  outfile: resolve(outDir, 'index.js'),
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: 'node22',
  packages: 'external',
  logLevel: 'warning',
})

const client = await build({
  entryPoints: [resolve(root, 'src/client/index.ts')],
  bundle: true,
  write: false,
  format: 'cjs',
  platform: 'browser',
  target: ['es2022'],
  jsx: 'automatic',
  jsxDev: false,
  external: [
    'react',
    'react/jsx-runtime',
    'react-dom',
    'react-dom/client',
    '@deepseek-ai/dsh-client-ui-primitives/client',
  ],
  plugins: [cssModules],
  absWorkingDir: root,
  logLevel: 'warning',
})

if (client.outputFiles.length !== 1) {
  throw new Error(`expected one client output file, got ${client.outputFiles.length}`)
}
writeFileSync(resolve(outDir, 'client.js'), clientBundle(client.outputFiles[0].text))

console.log(`built lib/index.js and lib/client.js (${stylesheets.size} stylesheet)`)

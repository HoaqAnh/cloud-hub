import { existsSync, statSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const sourceRoot = fileURLToPath(new URL('../src/', import.meta.url))

export function resolveSource(importer, specifier, root = sourceRoot) {
  const base = specifier.startsWith('@/')
    ? resolve(root, specifier.slice(2))
    : resolve(dirname(importer), specifier)
  return ['', '.ts', '.tsx', '/index.ts', '/index.tsx']
    .map((suffix) => base + suffix)
    .find((file) => existsSync(file) && statSync(file).isFile())
}

export const resolveAliasRule = {
  meta: { schema: [], messages: { missing: 'Cannot resolve application alias {{source}}.' } },
  create(context) {
    function check(node) {
      const source = node.source?.value
      if (
        typeof source === 'string' &&
        source.startsWith('@/') &&
        !resolveSource(context.filename, source)
      ) {
        context.report({ node, messageId: 'missing', data: { source } })
      }
    }
    return {
      ImportDeclaration: check,
      ExportNamedDeclaration: check,
      ExportAllDeclaration: check,
      ImportExpression: check,
    }
  },
}

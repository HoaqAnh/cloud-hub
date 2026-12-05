import { parseSync, traverse } from '@babel/core'
import { readFileSync, readdirSync } from 'node:fs'
import { extname, join, relative, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { resolveSource, sourceRoot } from './resolve-source.js'

function sourceFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = join(directory, entry.name)
    if (entry.isDirectory()) return sourceFiles(file)
    return /\.tsx?$/.test(file) && !/\.(?:test|spec|d)\.tsx?$/.test(file) ? [file] : []
  })
}

function dependencies(file) {
  const ast = parseSync(readFileSync(file, 'utf8'), {
    filename: file,
    configFile: false,
    babelrc: false,
    parserOpts: { plugins: extname(file) === '.tsx' ? ['typescript', 'jsx'] : ['typescript'] },
  })
  const edges = []
  function record({ node }) {
    if (typeof node.source?.value !== 'string') return
    const typeOnly =
      node.importKind === 'type' ||
      node.exportKind === 'type' ||
      (node.specifiers?.length > 0 &&
        node.specifiers.every((item) => item.importKind === 'type' || item.exportKind === 'type'))
    edges.push({ specifier: node.source.value, typeOnly })
  }
  traverse(ast, {
    ImportDeclaration: record,
    ExportNamedDeclaration: record,
    ExportAllDeclaration: record,
    ImportExpression: record,
  })
  return edges
}

function boundary(from, to) {
  const [sourceLayer, owner] = from.split('/')
  const [targetLayer, targetOwner] = to.split('/')
  if (sourceLayer === 'shared' && ['app', 'features'].includes(targetLayer))
    return 'shared dependency'
  if (sourceLayer === 'features' && targetLayer === 'app') return 'feature dependency on app'
  if (
    targetLayer === 'features' &&
    (sourceLayer !== 'features' || owner !== targetOwner) &&
    to !== 'features/' + targetOwner + '/index.ts'
  )
    return 'feature deep import'
}

export function inspectArchitecture(root = sourceRoot) {
  const graph = new Map()
  const errors = []
  const label = (file) => relative(root, file).split(sep).join('/')
  for (const file of sourceFiles(root)) {
    const from = label(file)
    const runtime = []
    for (const { specifier, typeOnly } of dependencies(file)) {
      if (!specifier.startsWith('.') && !specifier.startsWith('@/')) continue
      const target = resolveSource(file, specifier, root)
      if (!target) {
        errors.push(from + ': unresolved ' + specifier)
        continue
      }
      const to = label(target)
      const violation = boundary(from, to)
      if (violation) errors.push(violation + ': ' + from + ' -> ' + to)
      if (!typeOnly) runtime.push(to)
    }
    graph.set(from, runtime)
  }
  const visited = new Set()
  const active = new Set()
  const stack = []
  function visit(file) {
    if (active.has(file)) {
      errors.push('runtime cycle: ' + [...stack.slice(stack.indexOf(file)), file].join(' -> '))
      return
    }
    if (visited.has(file)) return
    visited.add(file)
    active.add(file)
    stack.push(file)
    for (const next of graph.get(file) ?? []) visit(next)
    stack.pop()
    active.delete(file)
  }
  for (const file of graph.keys()) visit(file)
  return errors
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const errors = inspectArchitecture()
  if (errors.length) {
    console.error(errors.join('\n'))
    process.exitCode = 1
  }
}

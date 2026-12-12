import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { ESLint } from 'eslint'
import { inspectArchitecture } from './architecture.js'

test('aliases and barrels resolve, type-only cycles disappear, and forbidden edges fail', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'cloudhub-graph-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  function put(file, code) {
    const target = join(root, file)
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, code)
  }
  put('features/a/index.ts', "export { value } from './private'")
  put('features/a/private.ts', "import type { T } from '@/shared/types'; export const value: T = 1")
  put('shared/types.ts', 'export type T = number')
  put('app/use.ts', "import { value } from '@/features/a'")
  put('cycle/a.ts', "import { type B } from './b'; export const a: B = 1")
  put('cycle/b.ts', "import './a'; export type B = number")
  assert.deepEqual(inspectArchitecture(root), [])
  put('cycle/a.ts', "export * from './b'")
  put('features/a/layer.ts', "import '@/app/use'")
  put('shared/types.ts', "import '@/features/a'")
  put('features/b/index.ts', "export { value } from '@/features/a/private'")
  const errors = inspectArchitecture(root).join('\n')
  for (const message of ['runtime cycle', 'feature dependency on app', 'shared dependency', 'feature deep import']) assert.ok(errors.includes(message), errors)
})

test('TSX accepts hook results and JSX maps, and rejects inline logic', async () => {
  const eslint = new ESLint()
  async function messages(code) {
    const [result] = await eslint.lintText(code, { filePath: 'src/app/fixture.tsx' })
    return result.messages
  }
  const valid = "import { useItems } from './use-items'; export function Items() { const items = useItems(); return <>{items.map(item => <button onClick={item.open}>{item.label}</button>)}</> }"
  assert.deepEqual(await messages(valid), [])
  assert.deepEqual(await messages("import { useTranslation } from 'react-i18next'; export function View() { const { t } = useTranslation(); return <p>{t('explorer.files')}</p> }"), [])
  for (const statement of [
    'return <button onClick={() => submit()} />',
    'useEffect(() => {}, []); return null',
    'const value = useQuery({}); return <p>{value}</p>',
    'return <p>{api.read()}</p>',
    'const value = 2 + 3; return <p>{value}</p>',
    "window.location.href = '/'; return null",
  ]) {
    const errors = await messages('export function View() {' + statement + '}')
    assert.ok(
      errors.some((error) => error.ruleId === 'view/render-only'),
      statement,
    )
  }
})

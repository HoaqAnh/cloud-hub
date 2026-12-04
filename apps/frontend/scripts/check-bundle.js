import assert from 'node:assert/strict'
import { build } from 'vite'

const marker = '__CLOUDHUB_UNUSED_BARREL_EXPORT__'
let checkedBarrel = false
const result = await build({
  logLevel: 'warn',
  build: { write: false },
  plugins: [
    {
      name: 'probe-account-barrel',
      enforce: 'pre',
      transform(code, id) {
        if (!id.replaceAll('\\', '/').endsWith('/src/features/accounts/index.ts')) return
        checkedBarrel = true
        return code + '\nexport const unusedBundleProbe = ' + JSON.stringify(marker)
      },
    },
  ],
})
assert.ok(checkedBarrel, 'Expected the accounts public API in the production build')
const chunks = [result]
  .flat()
  .flatMap((bundle) => bundle.output)
  .filter((item) => item.type === 'chunk')
assert.ok(
  chunks.every((chunk) => !chunk.code.includes(marker)),
  'Unused barrel export survived tree-shaking',
)
const byName = new Map(chunks.map((chunk) => [chunk.fileName, chunk]))
const eager = new Set()
function visit(name) {
  if (eager.has(name)) return
  eager.add(name)
  for (const next of byName.get(name)?.imports ?? []) visit(next)
}
for (const chunk of chunks.filter((item) => item.isEntry)) visit(chunk.fileName)
assert.ok(eager.size, 'Missing startup entry')
const lazyPages = ['dashboard', 'explorer'].map((page) => {
  const suffix = '/src/app/pages/' + page + '.tsx'
  const chunk = chunks.find((item) =>
    Object.keys(item.modules).some((id) => id.replaceAll('\\', '/').endsWith(suffix)),
  )
  assert.ok(chunk?.isDynamicEntry && !eager.has(chunk.fileName), page + ' must load on demand')
  return chunk.fileName
})
assert.equal(new Set(lazyPages).size, 2, 'Each lazy page must have its own chunk')
for (const chunk of chunks) console.log(chunk.fileName, Buffer.byteLength(chunk.code), 'bytes')

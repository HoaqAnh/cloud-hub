const jsx = (node) => ['JSXElement', 'JSXFragment'].includes(node?.type)
const reference = (node) => ['Identifier', 'MemberExpression'].includes(node?.type)
function componentArrow(node) {
  if (node?.type !== 'ArrowFunctionExpression') return false
  const declaration = node.parent
  return (
    declaration.type === 'ExportDefaultDeclaration' ||
    (declaration.type === 'VariableDeclarator' && /^[A-Z]/.test(declaration.id.name))
  )
}

const forbiddenGlobals = new Set([
  'window',
  'document',
  'localStorage',
  'sessionStorage',
  'navigator',
  'globalThis',
])

export const renderOnly = {
  meta: {
    schema: [],
    messages: { logic: 'Move {{kind}} to a .ts hook or utility and render its result.' },
  },
  create(context) {
    const customHooks = new Set()
    function report(node, kind) {
      context.report({ node, messageId: 'logic', data: { kind } })
    }
    function hook(call) {
      return call?.type === 'CallExpression' && customHooks.has(call.callee.name)
    }
    return {
      ImportDeclaration({ source, specifiers }) {
        if (source.value.startsWith('.') || source.value.startsWith('@/')) {
          for (const spec of specifiers) {
            if (/^use[A-Z]/.test(spec.imported?.name)) customHooks.add(spec.local.name)
          }
        }
      },
      VariableDeclarator(node) {
        if (!(
          reference(node.init) ||
          jsx(node.init) ||
          hook(node.init) ||
          componentArrow(node.init)
        ))
          report(node, 'computed values')
      },
      FunctionDeclaration(node) {
        if (!/^[A-Z]/.test(node.id?.name ?? '')) report(node, 'helper functions')
      },
      ArrowFunctionExpression(node) {
        if (componentArrow(node)) return
        const call = node.parent
        if (
          call.type !== 'CallExpression' ||
          call.callee.property?.name !== 'map' ||
          !jsx(node.body)
        )
          report(node, 'callbacks')
      },
      CallExpression(node) {
        if (hook(node) && node.parent.type === 'VariableDeclarator') return
        const callee = node.callee
        if (callee.name === 't' || callee.property?.name === 't') return
        if (callee.property?.name === 'map' && jsx(node.arguments[0]?.body)) return
        report(node, 'function calls')
      },
      Identifier(node) {
        if (forbiddenGlobals.has(node.name)) report(node, 'browser access')
      },
      'NewExpression, AssignmentExpression, UpdateExpression, AwaitExpression, ThrowStatement, ForStatement, WhileStatement, DoWhileStatement, ForOfStatement, ForInStatement, SwitchStatement, TryStatement, FunctionExpression'(
        node,
      ) {
        report(node, 'imperative code')
      },
      BinaryExpression(node) {
        if (!['===', '!==', '>', '>=', '<', '<='].includes(node.operator))
          report(node, 'calculations')
      },
    }
  },
}

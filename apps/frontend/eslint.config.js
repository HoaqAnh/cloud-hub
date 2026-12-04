import { renderOnly } from './scripts/render-only.js'
import { resolveAliasRule } from './scripts/resolve-source.js'
import babel from '@babel/eslint-parser'
import hooks from 'eslint-plugin-react-hooks'
import prettier from 'eslint-config-prettier/flat'

export default [
  { ignores: ['dist/**', 'coverage/**'] },
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      parser: babel,
      parserOptions: {
        requireConfigFile: false,
        babelOptions: {
          babelrc: false,
          configFile: false,
          parserOpts: { plugins: ['typescript', 'jsx'] },
        },
      },
    },
    plugins: { 'react-hooks': hooks, app: { rules: { 'resolve-alias': resolveAliasRule } } },
    rules: {
      'app/resolve-alias': 'error',
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
    },
  },
  {
    files: ['src/**/*.tsx'],
    ignores: ['**/*.test.tsx', '**/*.spec.tsx'],
    plugins: { view: { rules: { 'render-only': renderOnly } } },
    rules: { 'view/render-only': 'error' },
  },
  prettier,
]

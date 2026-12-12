import type { resources } from '@cloudhub/i18n'
import 'i18next'

declare module 'i18next' {
  interface CustomTypeOptions {
    resources: typeof resources.en
  }
}

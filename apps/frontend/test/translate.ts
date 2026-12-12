import { createInstance } from 'i18next'
import { initReactI18next } from 'react-i18next'

const i18n = createInstance()
await i18n.use(initReactI18next).init({ lng: 'cimode', resources: {} })

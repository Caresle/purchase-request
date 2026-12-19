import 'i18next'
import type { Translation } from './locales/en'

// Typed keys: t('nav.home') is checked at compile time, a typo fails the build.
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation'
    resources: { translation: Translation }
  }
}

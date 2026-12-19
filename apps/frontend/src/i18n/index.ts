import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { en } from './locales/en'
import { es } from './locales/es'

export const LANGUAGES = ['en', 'es'] as const
export type Language = (typeof LANGUAGES)[number]
export const LANGUAGE_STORAGE_KEY = 'pr-lang'

/** Saved choice first, then the browser's language, then English. */
export function detectLanguage(): Language {
  try {
    const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY)
    if (saved === 'en' || saved === 'es') return saved
  } catch {
    /* storage unavailable */
  }
  const browser = typeof navigator !== 'undefined' ? navigator.language : 'en'
  return browser.toLowerCase().startsWith('es') ? 'es' : 'en'
}

/** BCP 47 locale for dates and numbers. Prices are MXN, so Spanish uses Mexico's formats. */
export const localeOf = (lng: string) => (lng.startsWith('es') ? 'es-MX' : 'en-US')
export const currentLocale = () => localeOf(i18n.language ?? 'en')

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, es: { translation: es } },
  lng: detectLanguage(),
  fallbackLng: 'en',
  supportedLngs: LANGUAGES,
  interpolation: { escapeValue: false }, // React already escapes
  returnNull: false,
})

const syncHtmlLang = (lng: string) => {
  if (typeof document === 'undefined') return
  document.documentElement.lang = lng
  document.title = i18n.t('app.name')
}
syncHtmlLang(i18n.language)
i18n.on('languageChanged', syncHtmlLang)

export async function setLanguage(lng: Language) {
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, lng)
  } catch {
    /* ignore */
  }
  await i18n.changeLanguage(lng)
}

export default i18n

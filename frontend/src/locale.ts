import { createContext } from 'preact'
import { useContext } from 'preact/hooks'
import fr from './locales/fr.json'
import ar from './locales/ar.json'
import legacyDemoProducts from './locales/legacy-demo-products.json'

export type Locale = 'fr' | 'ar'
export type Message = keyof typeof fr
const messages: Record<Locale, Record<Message, string>> = { fr, ar }
export const LocaleContext = createContext<Locale>('fr')
export const localePreference = 'gofti.locale'
export const localeTag = { fr: 'fr-MA', ar: 'ar-MA' } as const
const formatLocale = { fr: 'fr-FR', ar: 'ar-MA-u-ca-gregory-nu-latn' } as const
const dateFormats = {
  fr: new Intl.DateTimeFormat(formatLocale.fr, { dateStyle: 'medium', timeStyle: 'short' }),
  ar: new Intl.DateTimeFormat(formatLocale.ar, { dateStyle: 'medium', timeStyle: 'short' }),
}
const pluralRules = { fr: new Intl.PluralRules('fr-FR'), ar: new Intl.PluralRules('ar-MA') }
const demoCities: Record<string, string> = {
  Casablanca: 'الدار البيضاء', Rabat: 'الرباط', Marrakech: 'مراكش', Agadir: 'أكادير', Fès: 'فاس',
}
const legacyProducts: Record<string, string[]> = legacyDemoProducts

// Use the URL to select the language, including when Back returns to a locale.
export function localeFromPath(path = location.pathname): Locale {
  return path.startsWith('/ar/') ? 'ar' : 'fr'
}

// Keep country-specific tags and document direction in sync.
export function applyLocale(locale: Locale) {
  document.documentElement.lang = localeTag[locale]
  document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr'
  document.title = translate(locale, 'appTitle')
  document.querySelector('link[rel="manifest"]')?.setAttribute('href', '/' + locale + '/app/manifest.webmanifest')
  const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  const alternate = document.querySelector<HTMLLinkElement>('link[hreflang="' + localeTag[locale] + '"]')
  if (canonical && alternate) canonical.href = alternate.href
}

// Substitute named values so each language can reorder the sentence.
export function translate(locale: Locale, key: Message, values: Record<string, string | number> = {}) {
  return messages[locale][key].replace(/\{(\w+)\}/g, (token, name: string) => String(values[name] ?? token))
}

// Share the same formatter across the app and its views.
export function copy(locale: Locale) {
  return { locale, t: translate.bind(null, locale) }
}

// Translate at render time so an opened view changes language in place.
export function useCopy() {
  return copy(useContext(LocaleContext))
}

// Use Moroccan Gregorian dates in Arabic and retain the French presentation.
export function displayDate(locale: Locale, date: string, dateOnly = false) {
  if (dateOnly) return new Intl.DateTimeFormat(formatLocale[locale], { dateStyle: 'long', timeZone: 'UTC' })
    .format(new Date(date + 'T00:00:00Z'))
  return dateFormats[locale].format(new Date(date))
}

// Use Arabic plural rules for the singular and dual. A count label handles
// larger values without needing an inflected noun after the number.
export function productCount(locale: Locale, count: number, additional = false) {
  const base = additional ? 'additionalCount' : 'productCount'
  const plural = pluralRules[locale].select(count)
  const key: Message = plural === 'one' && count === 1 ? `${base}One` : plural === 'two' ? `${base}Two` : base
  return translate(locale, key, { count })
}

// Match old demo names as well as IDs, so an unrelated product with the same
// ID never receives the wrong legacy label when viewed offline.
export function localizedName(locale: Locale, item: { name: string; name_ar?: string | null; id?: number }, kind?: 'city' | 'product') {
  if (locale === 'fr') return item.name
  if (item.name_ar) return item.name_ar
  if (kind === 'city' && demoCities[item.name]) return demoCities[item.name]
  const legacy = kind === 'product' ? legacyProducts[String(item.id)] : undefined
  if (legacy && legacy[0] === item.name) return legacy[1]
  return translate(locale, 'unknownLabel')
}

// Keep original provenance in storage and translate the known demo label.
export function localizedSource(locale: Locale, source: string, sourceAr?: string | null) {
  if (locale === 'fr') return source
  if (sourceAr) return sourceAr
  if (source === messages.fr.demoSource || source === 'Données synthétiques') return messages.ar.demoSource
  return translate(locale, 'sourceUnavailable')
}
